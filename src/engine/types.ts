export type Tex = { tex: WebGLTexture; fbo: WebGLFramebuffer | null; w: number; h: number };
export type UniformValue = number | readonly number[] | Tex;
export type Uniforms = Record<string, UniformValue>;

export type ParamValue = number | string;
export type Params = Record<string, ParamValue>;

type Base = { key: string; label: string };
export type RangeParam = Base & {
  type: 'range'; min: number; max: number; def: number;
  /** Multiplier between the stored value and the number shown to the user. */
  show?: number;
  /** How many decimals the shown number keeps. */
  digits?: number;
};
export type ColorParam = Base & { type: 'color'; def: string };
export type ChoiceParam = Base & { type: 'choice'; options: string[]; def: number };
export type TextParam = Base & { type: 'text'; def: string; maxLength: number };
export type SeedParam = Base & { type: 'seed'; def: number };
export type ParamDef = RangeParam | ColorParam | ChoiceParam | TextParam | SeedParam;

/** Tools an effect uses to build helper textures from the picture it receives. */
export type AuxTools = {
  /** Size of the picture being helped, in pixels. */
  w: number; h: number;
  /** False when only 8-bit targets exist, which cannot hold signed values. */
  float: boolean;
  pass(body: string, inputs: Uniforms, w: number, h: number): Tex;
  /** Gaussian blur. `sigma` is a fraction of the short side. */
  blur(input: Tex, sigma: number): Tex;
  /** Shrinks by area averaging. */
  shrink(input: Tex, w: number, h: number): Tex;
  upload(canvas: HTMLCanvasElement): Tex;
  release(...tex: Tex[]): void;
};

export type EffectDef = {
  id: string;
  name: string;
  group: 'Light' | 'Color' | 'Glow' | 'Lens' | 'Film' | 'Tape' | 'Digital' | 'Shine' | 'Finish';
  params: ParamDef[];
  /** GLSL defining vec3 effect(vec2 uv, vec3 c). Each parameter is a uniform named u_<key>. */
  shader: string;
  /** Up to two helper textures (uAux0, uAux1), always built from the whole picture at preview
   *  size. An export reuses them for every tile, so wide effects match and have no seams. */
  aux?(input: Tex, params: Params, tools: AuxTools): Tex[];
  /** Text and frames: stays solid when the look's intensity is lowered. */
  overlay?: boolean;
  /** Drawn around the finished photo rather than within the stack. See frame.ts. */
  frame?: boolean;
  /** Set by the editor from the photo, so it is not offered as a setting. */
  hidden?: boolean;
  /** How far the shader reads from its own pixel, as a fraction of the long side. */
  reach?(params: Params): number;
};

export type Layer = {
  /** Unique within a stack. */
  key: string;
  effect: string;
  on: boolean;
  opacity: number;
  params: Params;
};
