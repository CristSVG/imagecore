import { effects } from '../effects';
import { findFrame, frameLayout } from './frame';
import { COMPOSITE, COPY, effectShader, GAUSS, HALVE, passShader, VERTEX } from './glsl';
import { blendModes } from './blend';
import { drawStrokes } from './brush';
import { maskUniforms, type Mask } from './masks';
import { fitWithin, planTiles, withMargin, type Rect } from './tiles';
import type { AuxTools, EffectDef, Layer, Tex, Uniforms, UniformValue } from './types';

type Program = { program: WebGLProgram; locations: Map<string, WebGLUniformLocation | null> };
/** `split` shows the original left of that point, 0..1 across the finished picture; 1 shows only it. */
export type View = {
  intensity: number;
  split: number;
  /** A second look, mixed over the first. */
  mix?: MixIn | null;
  /** Shows where this mask applies. */
  mask?: Mask | null;
};
export type MixIn = { layers: Layer[]; amount: number };
/** Draws the part of the full-size photo that `rect` covers onto a canvas of that size. */
export type DrawPhoto = (context: CanvasRenderingContext2D, rect: Rect) => void;
type Parts = { orig: Tex; base: Tex; look: Tex; mixed: Tex };
/** Where a texture sits in the whole image, whose size is `full`. */
type Region = {
  rect: Rect;
  full: { w: number; h: number };
  /** The untouched photo over the same area, for masks. */
  photo: Tex;
};
/** A finished side picture, kept until its layers change. */
type Side = { key: string; tex: Tex };

const WHOLE = [0, 0, 1, 1] as const;
const POOL_LIMIT = 12;
const BRUSH_LIMIT = 8;
/** Brush masks are drawn at this size at most, for preview and export alike, so the two match. */
const BRUSH_SIDE = 1600;

const isTex = (v: UniformValue): v is Tex => typeof v === 'object' && 'tex' in v;
/** Red points up; green and blue sit a third of a turn to either side. */
const wheelToRgb = (value: string) => {
  const [x, y] = value.split(',').map(Number);
  return [-y, 0.866 * x + 0.5 * y, -0.866 * x + 0.5 * y];
};
const hexToRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

export class Engine {
  readonly gl: WebGL2RenderingContext;
  readonly maxTexture: number;
  private readonly float: boolean;
  private programs = new Map<string, Program>();
  private pool: Tex[] = [];
  private source: Tex | null = null;
  private result: Tex | null = null;
  /** The original with its text on, which a lowered intensity fades toward. */
  private base: Side | null = null;
  private mixed: Side | null = null;
  private keys: string[] = [];
  /** Painted masks as textures, the most recently used last. */
  private brushes = new Map<string, Tex>();
  /** The picture as it enters the layer being edited, so a drag skips the layers before it. */
  private checkpoint: { count: number; tex: Tex } | null = null;

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    this.float = !!(gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float'));
    this.maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    gl.bindVertexArray(gl.createVertexArray());
  }

  setSource(image: HTMLCanvasElement) {
    this.clearCache();
    if (this.source) this.destroy(this.source);
    this.pool.forEach((t) => this.destroy(t));
    this.pool = [];
    this.brushes.forEach((t) => this.destroy(t));
    this.brushes.clear();
    this.source = this.uploadTexture(image);
  }

  render(layers: Layer[], view: View) {
    if (!this.source) return;
    const active = visible(layers);
    const keys = active.map((l) => JSON.stringify(l));
    let same = 0;
    while (same < keys.length && same < this.keys.length && keys[same] === this.keys[same]) same++;

    if (!this.result || same < keys.length || keys.length !== this.keys.length) {
      if (this.checkpoint && this.checkpoint.count > same) this.dropCheckpoint();
      const { w, h } = this.source;
      const region = { rect: { x: 0, y: 0, w, h }, full: { w, h }, photo: this.source };
      let current = this.checkpoint?.tex ?? this.source;
      for (let i = this.checkpoint?.count ?? 0; i < active.length; i++) {
        if (i === same && i > 0 && this.checkpoint?.tex !== current) {
          this.dropCheckpoint();
          this.checkpoint = { count: i, tex: current };
        }
        const def = effects[active[i].effect];
        const aux = this.buildAux(def, active[i], current);
        const next = this.runLayer(def, active[i], current, aux, region);
        this.release(...aux);
        if (current !== this.source && current !== this.checkpoint?.tex) this.release(current);
        current = next;
      }
      if (this.result && this.result !== this.source && this.result !== this.checkpoint?.tex) this.release(this.result);
      this.result = current;
      this.keys = keys;
    }
    const { w, h } = this.source;
    const frame = findFrame(layers);
    const out = frameLayout(frame?.params, w, h);
    if (this.canvas.width !== out.w || this.canvas.height !== out.h) {
      this.canvas.width = out.w;
      this.canvas.height = out.h;
    }
    const region = { rect: { x: 0, y: 0, w, h }, full: { w, h }, photo: this.source };
    this.base = view.intensity < 1 ? this.updateSide(this.base, active.filter(isOverlay), region) : this.base;
    this.mixed = view.mix?.amount ? this.updateSide(this.mixed, visible(view.mix.layers), region) : this.mixed;
    const parts = { orig: this.source, base: this.base?.tex ?? this.source, look: this.result, mixed: this.mixed?.tex ?? this.source };
    this.composite(
      parts, view, frame, region,
      { x: -out.x, y: -out.y, w: out.w, h: out.h }, [0, 1], null,
    );
  }

  /** Renders at full size, tile by tile. `w` and `h` are the photo's, without a frame. */
  async export(
    drawPhoto: DrawPhoto, w: number, h: number, layers: Layer[], intensity: number,
    options: { mix?: MixIn | null; tile?: number; onProgress?: (done: number) => void } = {},
  ): Promise<HTMLCanvasElement> {
    if (!this.source) throw new Error('No picture is open');
    const active = visible(layers);
    const frame = findFrame(layers);
    const layout = frameLayout(frame?.params, w, h);
    const out = document.createElement('canvas');
    out.width = layout.w;
    out.height = layout.h;
    const ctx = out.getContext('2d');
    if (!ctx) throw new Error('Canvas too large');

    const mix = options.mix?.amount ? options.mix : null;
    const side = visible(mix?.layers ?? []);
    const auxes: Tex[][] = [], sideAuxes: Tex[][] = [];
    try {
      const { w: pw, h: ph } = this.source;
      const whole = { rect: { x: 0, y: 0, w: pw, h: ph }, full: { w: pw, h: ph }, photo: this.source };
      this.release(this.runStack(active, this.source, whole, (aux) => auxes.push(aux)));
      this.release(this.runStack(side, this.source, whole, (aux) => sideAuxes.push(aux)));

      const margin = Math.max(...[active, side].map((stack) =>
        Math.ceil(stack.reduce((sum, l) => sum + (effects[l.effect].reach?.(l.params) ?? 0), 0) * Math.max(w, h)) + 2 * stack.length));
      const size = Math.max(256, Math.min(options.tile ?? 2048, this.maxTexture - 2 * margin));
      const tiles = planTiles(layout.w, layout.h, size);
      const scratch = document.createElement('canvas');
      const sctx = scratch.getContext('2d')!;

      for (const [n, tile] of tiles.entries()) {
        const view = { ...tile, x: tile.x - layout.x, y: tile.y - layout.y };
        const rect = withMargin(view, margin, w, h);
        scratch.width = rect.w;
        scratch.height = rect.h;
        drawPhoto(sctx, rect);
        const orig = this.uploadTexture(scratch);
        const region = { rect, full: { w, h }, photo: orig };
        const run = (stack: Layer[], helpers: Tex[][], use = (_: Layer) => true) => stack.reduce((tex, layer, i) => {
          if (!use(layer)) return tex;
          const next = this.runLayer(effects[layer.effect], layer, tex, helpers[i], region);
          if (tex !== orig) this.release(tex);
          return next;
        }, orig);
        const look = run(active, auxes);
        const base = intensity < 1 ? run(active, auxes, isOverlay) : orig;
        const mixed = run(side, sideAuxes);
        const across = [tile.x / layout.w, tile.w / layout.w];
        ctx.putImageData(this.read({ orig, base, look, mixed }, { intensity, split: 0, mix }, frame, region, view, across), tile.x, tile.y);
        for (const tex of [look, base, mixed]) if (tex !== orig) this.release(tex);
        this.destroy(orig);
        options.onProgress?.((n + 1) / tiles.length);
        await new Promise((r) => setTimeout(r));
      }
      return out;
    } finally {
      [...auxes, ...sideAuxes].forEach((a) => this.release(...a));
    }
  }

  /** Renders another small picture, without its frame, leaving the open one alone. */
  thumbnail(image: HTMLCanvasElement, layers: Layer[], view: View = { intensity: 1, split: 0 }): ImageData {
    const source = this.uploadTexture(image);
    const rect = { x: 0, y: 0, w: image.width, h: image.height };
    const region = { rect, full: { w: rect.w, h: rect.h }, photo: source };
    const active = visible(layers);
    const run = (stack: Layer[]) => this.runStack(stack, source, region, (aux) => this.release(...aux));
    const look = run(active);
    const base = view.intensity < 1 ? run(active.filter(isOverlay)) : source;
    const mixed = view.mix?.amount ? run(visible(view.mix.layers)) : source;
    const pixels = this.read({ orig: source, base, look, mixed }, view, undefined, region, rect, [0, 1]);
    for (const tex of [look, base, mixed]) if (tex !== source) this.release(tex);
    this.destroy(source);
    return pixels;
  }

  /** What the layers do to every color, as a table with red changing fastest. Values are sRGB, 0..1.
   *  Only meaningful for layers that are `colorOnly` and have no mask. */
  colorTable(layers: Layer[], size: number): Float32Array {
    const { gl } = this;
    const w = size * size, h = size, step = (i: number) => i / (size - 1);
    const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const out = new Float32Array(size ** 3 * 3), input = new Float32Array(w * h * 4);
    const each = (visit: (at: number, to: number, rgb: number[]) => void) => {
      for (let b = 0; b < size; b++) for (let g = 0; g < size; g++) for (let r = 0; r < size; r++) {
        visit((g * w + b * size + r) * 4, (b * size * size + g * size + r) * 3, [step(r), step(g), step(b)]);
      }
    };
    each((at, to, rgb) => { input.set([...rgb.map(linear), 1], at); out.set(rgb, to); });
    const active = visible(layers);
    if (!active.length) return out;
    const source = this.dataTexture(input, w, h);
    const region = { rect: { x: 0, y: 0, w, h }, full: { w, h }, photo: source };
    const result = this.runStack(active, source, region, (aux) => this.release(...aux));
    gl.bindFramebuffer(gl.FRAMEBUFFER, result.fbo);
    if (this.float) {
      const pixels = new Float32Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, pixels);
      const encode = (v: number) => (v <= 0.0031308 ? Math.max(0, v) * 12.92 : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055);
      each((at, to) => out.set([...pixels.subarray(at, at + 3)].map(encode), to));
    } else {
      const pixels = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      each((at, to) => out.set([...pixels.subarray(at, at + 3)].map((v) => v / 255), to));
    }
    this.release(result);
    this.destroy(source);
    return out;
  }

  /** Frees the graphics memory at once. The engine cannot be used afterwards. */
  dispose() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  private brushTexture(mask: Mask | null | undefined, full: { w: number; h: number }): Uniforms {
    if (mask?.type !== 'brush') return {};
    const { w, h } = fitWithin(full.w, full.h, BRUSH_SIDE);
    const key = `${w}x${h}:${mask.params.strokes}`;
    const tex = this.brushes.get(key) ?? this.uploadTexture(drawStrokes(String(mask.params.strokes), w, h));
    this.brushes.delete(key);
    this.brushes.set(key, tex);
    if (this.brushes.size > BRUSH_LIMIT) {
      const [oldest, old] = this.brushes.entries().next().value!;
      this.brushes.delete(oldest);
      this.destroy(old);
    }
    return { uMaskTex: tex };
  }

  /** Call when something outside the layers changed, such as a font finishing loading. */
  invalidate() {
    this.clearCache();
  }

  private clearCache() {
    if (this.result && this.result !== this.source && this.result !== this.checkpoint?.tex) this.release(this.result);
    this.result = null;
    this.keys = [];
    this.dropCheckpoint();
    this.dropSide(this.base);
    this.dropSide(this.mixed);
    this.base = this.mixed = null;
  }

  private dropSide(side: Side | null) {
    if (side && side.tex !== this.source) this.release(side.tex);
  }

  private updateSide(side: Side | null, layers: Layer[], region: Region): Side {
    const key = JSON.stringify(layers);
    if (side?.key === key) return side;
    this.dropSide(side);
    return { key, tex: this.runStack(layers, this.source!, region, (aux) => this.release(...aux)) };
  }

  /** Runs layers in order. Each layer's helper textures go to `onAux` once it has been drawn. */
  private runStack(layers: Layer[], input: Tex, region: Region, onAux: (aux: Tex[]) => void): Tex {
    let current = input;
    for (const layer of layers) {
      const def = effects[layer.effect];
      const aux = this.buildAux(def, layer, current);
      const next = this.runLayer(def, layer, current, aux, region);
      onAux(aux);
      if (current !== input) this.release(current);
      current = next;
    }
    return current;
  }

  private dropCheckpoint() {
    if (this.checkpoint && this.checkpoint.tex !== this.result) this.release(this.checkpoint.tex);
    this.checkpoint = null;
  }

  private buildAux(def: EffectDef, layer: Layer, input: Tex): Tex[] {
    return def.aux?.(input, layer.params, this.tools(input)) ?? [];
  }

  private runLayer(def: EffectDef, layer: Layer, input: Tex, aux: Tex[], region: Region): Tex {
    const uniforms: Uniforms = {
      uTex: input,
      uTile: tileUniform(region),
      uRes: [region.full.w, region.full.h],
      uOrigin: [region.rect.x, region.rect.y],
      uOpacity: layer.opacity,
      uBlend: Math.max(0, blendModes.indexOf(layer.blend)),
      uPhoto: region.photo,
      ...maskUniforms(layer.mask),
      ...this.brushTexture(layer.mask, region.full),
    };
    aux.forEach((t, i) => (uniforms[`uAux${i}`] = t));
    Object.assign(uniforms, settings(layer));
    const out = this.acquire(input.w, input.h);
    this.draw(effectShader(def.shader), uniforms, out);
    return out;
  }

  /** Draws `view`, a rectangle in photo pixels that may reach out over the frame. */
  private composite(
    parts: Parts, { intensity, split, mix, mask }: View, frame: Layer | undefined, { rect, full }: Omit<Region, 'photo'>,
    view: Rect, across: number[], into: Tex | null,
  ) {
    this.draw(passShader(COMPOSITE), {
      ...(frame ? settings(frame) : {}),
      ...maskUniforms(mask),
      ...this.brushTexture(mask, full),
      uFramed: frame ? 1 : 0,
      uTex: parts.look,
      uBase: parts.base,
      uOrig: parts.orig,
      uMixed: parts.mixed,
      uMix: mix?.amount ?? 0,
      uTile: tileUniform({ rect, full }),
      uView: [view.x / full.w, view.y / full.h, view.w / full.w, view.h / full.h],
      uOutX: across,
      uRes: [full.w, full.h],
      uIntensity: intensity,
      uSplit: split,
    }, into, view.w, view.h);
  }

  private read(parts: Parts, view: View, frame: Layer | undefined, region: Region, area: Rect, across: number[]): ImageData {
    const { gl } = this;
    const target = this.createTexture(area.w, area.h, gl.RGBA8);
    this.composite(parts, view, frame, region, area, across, target);
    const image = new ImageData(area.w, area.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    gl.readPixels(0, 0, area.w, area.h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(image.data.buffer));
    this.destroy(target);
    return image;
  }

  private tools(input: Tex): AuxTools {
    const pass: AuxTools['pass'] = (body, inputs, w, h) => {
      const out = this.acquire(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
      this.draw(passShader(body), { uTile: WHOLE, uRes: [out.w, out.h], ...inputs }, out);
      return out;
    };
    const shrink: AuxTools['shrink'] = (tex, w, h) => {
      let current = tex;
      while (current.w / 2 >= w && current.h / 2 >= h) {
        const next = pass(HALVE, { uTex: current }, current.w / 2, current.h / 2);
        if (current !== tex) this.release(current);
        current = next;
      }
      const out = pass(COPY, { uTex: current }, w, h);
      if (current !== tex) this.release(current);
      return out;
    };
    const blur: AuxTools['blur'] = (tex, sigma) => {
      // Work at a size where the blur spans about five pixels: same result, constant cost.
      const target = sigma * Math.min(input.w, input.h);
      const k = Math.min(1, 5 / Math.max(target, 0.01));
      const w = Math.max(4, Math.round(input.w * k));
      const h = Math.max(4, Math.round(input.h * k));
      const small = shrink(tex, w, h);
      const uSigma = Math.max(0.3, sigma * Math.min(w, h));
      const across = pass(GAUSS, { uTex: small, uDir: [1 / w, 0], uSigma }, w, h);
      const out = pass(GAUSS, { uTex: across, uDir: [0, 1 / h], uSigma }, w, h);
      this.release(small, across);
      return out;
    };
    return {
      w: input.w, h: input.h, float: this.float, pass, blur, shrink,
      data: (values, w, h) => this.dataTexture(values, w, h),
      upload: (canvas) => this.uploadTexture(canvas, true),
      release: (...t) => this.release(...t),
    };
  }

  private draw(fragment: string, uniforms: Uniforms, target: Tex | null, w = target!.w, h = target!.h) {
    const { gl } = this;
    const p = this.program(fragment);
    gl.useProgram(p.program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.fbo ?? null);
    gl.viewport(0, 0, w, h);
    gl.uniform1f(this.location(p, 'uFlip'), target ? 1 : -1);
    let unit = 0;
    for (const [name, value] of Object.entries(uniforms)) {
      const at = this.location(p, name);
      if (!at) continue;
      if (typeof value === 'number') gl.uniform1f(at, value);
      else if (isTex(value)) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, value.tex);
        gl.uniform1i(at, unit++);
      } else if (value.length === 2) gl.uniform2fv(at, value);
      else if (value.length === 3) gl.uniform3fv(at, value);
      else gl.uniform4fv(at, value);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private program(fragment: string): Program {
    const known = this.programs.get(fragment);
    if (known) return known;
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        throw new Error(`Shader failed to compile: ${gl.getShaderInfoLog(shader)}`);
      }
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(`Shader failed to link: ${gl.getProgramInfoLog(program)}`);
    }
    const entry = { program, locations: new Map() };
    this.programs.set(fragment, entry);
    return entry;
  }

  private location(p: Program, name: string) {
    if (!p.locations.has(name)) p.locations.set(name, this.gl.getUniformLocation(p.program, name));
    return p.locations.get(name)!;
  }

  private acquire(w: number, h: number): Tex {
    const i = this.pool.findIndex((t) => t.w === w && t.h === h);
    if (i >= 0) return this.pool.splice(i, 1)[0];
    const { gl } = this;
    // The sRGB fallback decodes and encodes in hardware, so shaders see linear light either way.
    return this.float
      ? this.createTexture(w, h, gl.RGBA16F)
      : this.createTexture(w, h, gl.SRGB8_ALPHA8);
  }

  private release(...textures: Tex[]) {
    for (const t of textures) {
      if (t === this.source) continue;
      if (!t.fbo) { this.destroy(t); continue; }
      this.pool.push(t);
      if (this.pool.length > POOL_LIMIT) this.destroy(this.pool.shift()!);
    }
  }

  private destroy(t: Tex) {
    this.gl.deleteTexture(t.tex);
    if (t.fbo) this.gl.deleteFramebuffer(t.fbo);
  }

  private createTexture(w: number, h: number, internal: number): Tex {
    const { gl } = this;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, internal, w, h);
    this.setSampling(gl.LINEAR);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fbo, w, h };
  }

  private dataTexture(values: Float32Array, w: number, h: number): Tex {
    const { gl } = this;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, values);
    this.setSampling(gl.LINEAR);
    return { tex, fbo: null, w, h };
  }

  private uploadTexture(image: HTMLCanvasElement, mipmaps = false): Tex {
    const { gl } = this;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
    if (mipmaps) gl.generateMipmap(gl.TEXTURE_2D);
    this.setSampling(mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    return { tex, fbo: null, w: image.width, h: image.height };
  }

  private setSampling(min: number) {
    const { gl } = this;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
}

const visible = (layers: Layer[]) => layers.filter((l) => l.on && l.opacity > 0 && !effects[l.effect].frame && (effects[l.effect].ready?.(l.params) ?? true));
const isOverlay = (layer: Layer) => !!effects[layer.effect].overlay;

const settings = (layer: Layer): Uniforms => {
  const uniforms: Uniforms = {};
  for (const p of effects[layer.effect].params) {
    const v = layer.params[p.key], name = `u_${p.key}`;
    if (p.type === 'color') uniforms[name] = hexToRgb(String(v));
    else if (p.type === 'wheel') uniforms[name] = wheelToRgb(String(v));
    else if (typeof p.def === 'number') uniforms[name] = Number(v);
  }
  return uniforms;
};

const tileUniform = ({ rect, full }: Omit<Region, 'photo'>) => [rect.x / full.w, rect.y / full.h, rect.w / full.w, rect.h / full.h];
