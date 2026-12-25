import { SvelteSet } from 'svelte/reactivity';
import { cores, findCore } from '../cores';
import { measureAdapt } from '../document/adapt';
import { croppedSize, noCrop, type Crop } from '../document/crop';
import { createDoc, mixLayers, newLayer, newLayerIndex, setVibe, surprise, type Doc, type PhotoSettings } from '../document/document';
import { History } from '../document/history';
import { download, drawPhoto, encode, extensions, openPhoto, photoDrawer, PhotoError, scalePhoto, type ExportFormat, type Photo } from '../document/photo';
import { cleanName, freeKey, fromLook, LookError, lutsOf, toLook, type Look } from '../document/look';
import { LutError, parseCube, rememberLut, type Lut } from '../effects/lut';
import { Engine, type MixIn } from '../engine/engine';
import { findFrame, frameLayout } from '../engine/frame';
import { fitWithin } from '../engine/tiles';
import type { Layer, ParamValue } from '../engine/types';
import { discard, keep, loadAll, type SavedLook } from '../storage/library';
import { lookFromFile, lookFromHash, lookToFile, lookToHash } from '../storage/share';

/** Helper textures are built at this size for both preview and export, so the two match. */
const PREVIEW_SIDE = 1600;
const THUMB_SIDE = 220;

export class Editor {
  doc = $state<Doc>(createDoc(null));
  photo = $state.raw<Photo | null>(null);
  /** Preview size of the cropped photo, before any frame. */
  photoSize = $state.raw({ w: 0, h: 0 });
  /** Preview size of the finished picture. */
  size = $derived(frameLayout(findFrame(this.doc.layers)?.params, this.photoSize.w, this.photoSize.h));
  /** Looks the user saved, newest first. */
  saved = $state.raw<SavedLook[]>([]);
  luts = $state.raw<Lut[]>([]);
  /** The look as picked, before any edits. Resets go back to this. */
  start = $derived.by(() => this.pristine(this.doc.look, this.doc.core));
  /** Key of the layer whose mask is being placed on the photo. */
  maskKey = $state<string | null>(null);
  shownMask = $derived(this.doc.layers.find((l) => l.key === this.maskKey)?.mask ?? null);
  /** Key of the layer just added, so its settings start open. */
  added = '';
  thumbs = $state.raw<Record<string, ImageData>>({});
  comparing = $state(false);
  cropping = $state(false);
  splitOn = $state(false);
  split = $state(0.5);
  canUndo = $state(false);
  canRedo = $state(false);
  opening = $state(false);
  message = $state('');
  unsupported = $state(false);
  /** What Surprise me must leave alone in the current core. */
  lockedVibes = new SvelteSet<string>();
  lockedLayers = new SvelteSet<string>();

  private engine: Engine | null = null;
  private preview: HTMLCanvasElement | null = null;
  private history = new History(JSON.stringify(createDoc(null)));
  /** Edits made to each core this session, so trying another core does not lose them. */
  private visited: Record<string, Doc> = {};
  private adaptLayer: Layer | null = null;
  private shownCrop = '';
  private shownAdapt = true;
  private thumbTimer = 0;
  private thumbQueue: string[] = [];
  private frame = 0;
  private opened = 0;

  attach(canvas: HTMLCanvasElement) {
    try {
      this.engine = new Engine(canvas);
    } catch {
      this.unsupported = true;
      return;
    }
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.engine = null;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.engine = new Engine(canvas);
      if (this.preview) this.engine.setSource(this.preview);
      this.requestRender();
    });
    // Stamps are drawn with these. The browser will not fetch them until something uses them.
    Promise.allSettled(['20px VT323', '20px Michroma'].map((f) => document.fonts.load(f))).then(() => {
      this.engine?.invalidate();
      this.requestRender();
      this.renderThumbs();
    });
  }

  requestRender() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      const doc = $state.snapshot(this.doc);
      this.updatePreview(doc);
      this.engine?.render(this.stack(doc), {
        intensity: doc.intensity,
        split: this.comparing ? 1 : this.splitOn ? this.split : 0,
        mix: this.mixIn(doc),
        mask: this.comparing ? null : doc.layers.find((l) => l.key === this.maskKey)?.mask,
      });
    });
  }

  /** The layers to draw, starting with the correction for this photo. */
  private stack(doc: Doc, layers = doc.layers): Layer[] {
    return doc.adapt && doc.core && this.adaptLayer ? [this.adaptLayer, ...layers] : layers;
  }

  private mixIn = (doc: Doc): MixIn | null => doc.mix && { layers: this.stack(doc, mixLayers(doc)), amount: doc.mix.amount };

  private pristine(id: string | null, core = id, photo?: PhotoSettings): Doc {
    const saved = this.saved.find((s) => s.id === id);
    return saved ? fromLook(saved.look, id, photo) : createDoc(core, photo);
  }

  nameOf(id: string | null): string {
    return this.saved.find((s) => s.id === id)?.look.name ?? findCore(id)?.name ?? findCore(this.doc.core)?.name ?? 'Original';
  }

  /** Cuts the preview again when the crop changed, including through undo. */
  private updatePreview(doc: Doc) {
    if (!this.photo) return;
    const crop = JSON.stringify(doc.crop);
    const cut = crop !== this.shownCrop;
    if (cut) {
      this.shownCrop = crop;
      const full = croppedSize(doc.crop, this.photo.w, this.photo.h);
      const { w, h } = fitWithin(full.w, full.h, PREVIEW_SIDE);
      this.preview = drawPhoto(this.photo.image, doc.crop, w, h);
      this.photoSize = { w, h };
      const small = scalePhoto(this.preview, ...fit(this.preview, 128));
      this.adaptLayer = measureAdapt(small.getContext('2d')!.getImageData(0, 0, small.width, small.height).data);
      this.engine?.setSource(this.preview);
    }
    if (cut || doc.adapt !== this.shownAdapt) {
      this.shownAdapt = doc.adapt;
      this.renderThumbs();
    }
  }

  async open(file: Blob, name: string) {
    const turn = ++this.opened;
    this.opening = true;
    this.message = '';
    try {
      const photo = await openPhoto(file, name);
      if (turn !== this.opened) return photo.image.close();
      this.photo?.image.close();
      this.photo = photo;
      this.shownCrop = '';
      this.cropping = false;
      // The look carries over to the next photo; the crop and the undo steps belong to the last one.
      this.doc = this.doc.layers.length ? { ...$state.snapshot(this.doc), crop: noCrop() } : createDoc(cores[0].id);
      this.history = new History(JSON.stringify(this.doc));
      this.updateHistory();
      this.requestRender();
    } catch (e) {
      if (turn === this.opened) this.message = e instanceof PhotoError ? e.message : 'That photo is too large for this browser.';
    } finally {
      if (turn === this.opened) this.opening = false;
    }
  }

  async openSample() {
    try {
      const response = await fetch('./sample.jpg');
      if (!response.ok) throw new Error();
      await this.open(await response.blob(), 'cat.jpg');
    } catch {
      this.message = 'The sample photo did not load. Check your connection, or open a photo of your own.';
    }
  }

  chooseCore(id: string | null) {
    if (id === this.doc.look) return;
    this.visited[this.doc.look ?? ''] = $state.snapshot(this.doc);
    const { crop, adapt } = $state.snapshot(this.doc);
    this.doc = { ...(this.visited[id ?? ''] ?? this.pristine(id)), crop, adapt };
    this.maskKey = null;
    this.lockedVibes.clear();
    this.lockedLayers.clear();
    this.commit();
  }

  resetCore() {
    this.doc = this.pristine(this.doc.look, this.doc.core, $state.snapshot(this.doc));
    this.maskKey = null;
    this.commit();
  }

  moveVibe(id: string, value: number) {
    setVibe(this.doc, id, value);
  }

  surprise() {
    if (!this.doc.layers.length) this.chooseCore(cores[Math.floor(Math.random() * cores.length)].id);
    surprise(this.doc, { vibes: this.lockedVibes, layers: this.lockedLayers });
    this.commit();
  }

  applyCrop(crop: Crop) {
    this.doc.crop = crop;
    this.cropping = false;
    this.commit();
  }

  setParam(layer: number, key: string, value: ParamValue) {
    this.doc.layers[layer].params[key] = value;
  }

  addEffect(effect: string) {
    const key = freeKey(effect, new Set([...this.doc.layers, ...this.start.layers].map((l) => l.key)));
    this.added = key;
    this.doc.layers.splice(newLayerIndex(this.doc.layers), 0, newLayer(effect, key));
    this.commit();
  }

  duplicateLayer(index: number) {
    const layer = $state.snapshot(this.doc.layers[index]) as Layer;
    layer.key = freeKey(layer.effect, new Set([...this.doc.layers, ...this.start.layers].map((l) => l.key)));
    this.added = layer.key;
    this.doc.layers.splice(index + 1, 0, layer);
    this.commit();
  }

  removeLayer(index: number) {
    this.doc.layers.splice(index, 1);
    this.commit();
  }

  moveLayer(from: number, to: number) {
    to = Math.min(this.doc.layers.length - 1, Math.max(0, to));
    if (to === from) return;
    this.doc.layers.splice(to, 0, ...this.doc.layers.splice(from, 1));
    this.commit();
  }

  /** Lays a second look over this one, as it was last edited. */
  chooseMix(id: string) {
    const other = id ? $state.snapshot(this.visited[id]) ?? this.pristine(id) : null;
    this.doc.mix = other && { look: id, name: this.nameOf(id), amount: this.doc.mix?.amount ?? 0.5, layers: other.layers };
    this.commit();
  }

  /** Moves the shown mask to a point on the photo, or picks the color there. */
  placeMask(x: number, y: number) {
    const mask = this.shownMask;
    if (!mask || !this.preview) return;
    x = Math.min(1, Math.max(0, x));
    y = Math.min(1, Math.max(0, y));
    if (mask.type === 'color') {
      const at = (v: number, size: number) => Math.min(size - 1, Math.floor(v * size));
      const [r, g, b] = this.preview.getContext('2d')!.getImageData(at(x, this.preview.width), at(y, this.preview.height), 1, 1).data;
      mask.params.color = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    } else if ('x' in mask.params) Object.assign(mask.params, { x, y });
  }

  /** Loads what the user kept, then a look carried by the address, if any. */
  async load() {
    try {
      const [saved, luts] = await Promise.all([loadAll('looks'), loadAll('luts')]);
      this.addLuts(luts);
      this.saved = saved.sort((a, b) => b.saved - a.saved);
      this.renderThumbs();
    } catch {
      // Storage can be blocked, such as in a private window. Saving will say so.
    }
    await this.openLink();
  }

  async openLink() {
    try {
      const look = await lookFromHash(location.hash);
      if (!look) return;
      history.replaceState(null, '', location.pathname + location.search);
      const missing = lutsOf(look).some((id) => !this.luts.some((l) => l.id === id));
      this.useLook(look, missing ? ' It uses a LUT file, which links leave out.' : '');
    } catch (e) {
      this.message = e instanceof LookError ? e.message : 'That link did not work.';
    }
  }

  private useLook(look: Look, note = '') {
    this.visited[this.doc.look ?? ''] = $state.snapshot(this.doc);
    this.doc = fromLook(look, look.core, $state.snapshot(this.doc));
    this.maskKey = null;
    this.lockedVibes.clear();
    this.lockedLayers.clear();
    this.commit();
    this.message = (this.photo ? `"${look.name}" is on your photo. Save it to keep it.` : `"${look.name}" is ready. Open a photo to see it.`) + note;
  }

  private addLuts(luts: Lut[]) {
    luts.forEach(rememberLut);
    this.luts = [...this.luts.filter((l) => !luts.some((n) => n.id === l.id)), ...luts];
    this.engine?.invalidate();
    this.requestRender();
  }

  private async keepLuts(luts: Lut[]) {
    this.addLuts(luts);
    try {
      await Promise.all(luts.map((l) => keep('luts', l)));
    } catch {
      this.message = 'This browser would not store the LUT, so it lasts until you close the page.';
    }
  }

  /** Any file the user hands over: a look, a LUT or a photo. */
  async openFile(file: File) {
    if (/\.(json|imagecore)$/i.test(file.name)) return this.openLook(file);
    if (/\.cube$/i.test(file.name)) {
      if (!this.photo) { this.message = 'Open a photo first, then add the LUT.'; return; }
      const id = await this.readLut(file);
      if (!id) return;
      this.addEffect('lut');
      this.setParam(this.doc.layers.findIndex((l) => l.key === this.added), 'table', id);
      return this.commit();
    }
    return this.open(file, file.name);
  }

  async openLook(file: File) {
    try {
      const { look, luts } = lookFromFile(await file.text());
      await this.keepLuts(luts);
      this.useLook(look);
    } catch (e) {
      this.message = e instanceof LookError ? e.message : 'That file could not be read.';
    }
  }

  /** Returns the id of the loaded table, or null after explaining why it failed. */
  async readLut(file: File): Promise<string | null> {
    try {
      const lut = parseCube(await file.text(), file.name);
      await this.keepLuts([lut]);
      return lut.id;
    } catch (e) {
      this.message = e instanceof LutError ? e.message : 'That LUT could not be read.';
      return null;
    }
  }

  isSaved = $derived(this.saved.some((s) => s.id === this.doc.look));

  /** Keeps the current look in this browser, in place of the saved one it came from if `replace`. */
  async saveLook(name: string, replace: boolean) {
    const id = replace && this.isSaved ? this.doc.look! : `my-${crypto.randomUUID()}`;
    const entry = { id, saved: Date.now(), look: toLook($state.snapshot(this.doc) as Doc, cleanName(name)) };
    try {
      await keep('looks', entry);
    } catch {
      throw new LookError('This browser would not store the look. Save it as a file instead.');
    }
    this.saved = [entry, ...this.saved.filter((s) => s.id !== id)];
    this.doc.look = id;
    this.commit();
    this.renderThumbs([id]);
  }

  async deleteLook() {
    const { look: id, core } = this.doc;
    if (!id || !this.isSaved) return;
    try {
      await discard('looks', id);
    } catch {
      throw new LookError('This browser would not delete the look. Reload the page and try again.');
    }
    this.saved = this.saved.filter((s) => s.id !== id);
    delete this.visited[id];
    // The picture stays as it is; it only stops being a saved look.
    this.doc.look = core;
    this.commit();
  }

  async shareLink(name: string): Promise<string> {
    return location.origin + location.pathname + await lookToHash(toLook($state.snapshot(this.doc) as Doc, cleanName(name)));
  }

  downloadLook(name: string) {
    const clean = cleanName(name);
    download(lookToFile(toLook($state.snapshot(this.doc) as Doc, clean)), `${clean.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}.imagecore.json`);
  }

  usesLut = $derived(lutsOf(this.doc).length > 0);

  /** Ends one edit. A slider drag is many changes and one commit. */
  commit() {
    this.history.commit(JSON.stringify(this.doc));
    this.updateHistory();
  }

  undo() { this.restore(this.history.undo()); }
  redo() { this.restore(this.history.redo()); }

  private restore(state: string | null) {
    if (state) this.doc = JSON.parse(state);
    this.updateHistory();
  }

  private updateHistory() {
    this.canUndo = this.history.canUndo;
    this.canRedo = this.history.canRedo;
  }

  /** One thumbnail at a time, so the page keeps responding while they fill in. */
  private renderThumbs(only?: string[]) {
    clearTimeout(this.thumbTimer);
    if (!this.preview) return;
    const small = scalePhoto(this.preview, ...fit(this.preview, THUMB_SIDE));
    this.thumbQueue = [...new Set([...(only ? this.thumbQueue : ['', ...this.saved.map((s) => s.id), ...cores.map((c) => c.id)]), ...(only ?? [])])];
    const next = () => {
      const id = this.thumbQueue.shift();
      if (id === undefined || !this.engine) return;
      const doc = this.pristine(id || null, id || null, { crop: noCrop(), adapt: this.shownAdapt });
      this.thumbs = { ...this.thumbs, [id]: this.engine.thumbnail(small, this.stack(doc), { intensity: doc.intensity, split: 0, mix: this.mixIn(doc) }) };
      this.thumbTimer = window.setTimeout(next, 16);
    };
    this.thumbTimer = window.setTimeout(next, 16);
  }

  /** Size of the exported file when its long side is at most `side`; 0 means full size. */
  exportSize(side: number) {
    const full = croppedSize(this.doc.crop, this.photo!.w, this.photo!.h);
    const params = findFrame(this.doc.layers)?.params;
    const whole = frameLayout(params, full.w, full.h);
    const k = side ? Math.min(1, side / Math.max(whole.w, whole.h)) : 1;
    const photo = { w: Math.max(1, Math.round(full.w * k)), h: Math.max(1, Math.round(full.h * k)) };
    return { photo, whole: frameLayout(params, photo.w, photo.h) };
  }

  async exportPhoto(side: number, format: ExportFormat, quality: number, onProgress: (done: number) => void) {
    const { photo, engine } = this;
    if (!photo || !engine) throw new PhotoError('Open a photo first.');
    const doc = $state.snapshot(this.doc);
    const { w, h } = this.exportSize(side).photo;
    try {
      const canvas = await engine.export(photoDrawer(photo.image, doc.crop, w, h), w, h, this.stack(doc), doc.intensity, { onProgress, mix: this.mixIn(doc) });
      download(await encode(canvas, format, quality), `${photo.name}-${this.isSaved ? this.nameOf(doc.look).replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase() : doc.core ?? 'edited'}.${extensions[format]}`);
    } catch (e) {
      throw e instanceof PhotoError ? e : new PhotoError('This browser ran out of room for an image that large. Choose a smaller size.');
    }
  }
}

function fit(canvas: HTMLCanvasElement, side: number): [number, number] {
  const k = Math.min(1, side / Math.max(canvas.width, canvas.height));
  return [Math.max(1, Math.round(canvas.width * k)), Math.max(1, Math.round(canvas.height * k))];
}
