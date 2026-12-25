import { SvelteSet } from 'svelte/reactivity';
import { cores } from '../cores';
import { measureAdapt } from '../document/adapt';
import { croppedSize, noCrop, type Crop } from '../document/crop';
import { createDoc, setVibe, surprise, type Doc } from '../document/document';
import { History } from '../document/history';
import { download, drawPhoto, encode, extensions, openPhoto, photoDrawer, PhotoError, scalePhoto, type ExportFormat, type Photo } from '../document/photo';
import { Engine } from '../engine/engine';
import { findFrame, frameLayout } from '../engine/frame';
import { fitWithin } from '../engine/tiles';
import type { Layer, ParamValue } from '../engine/types';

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
      });
    });
  }

  /** The layers to draw, starting with the correction for this photo. */
  private stack(doc: Doc): Layer[] {
    return doc.adapt && doc.core && this.adaptLayer ? [this.adaptLayer, ...doc.layers] : doc.layers;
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
      this.doc = this.doc.core ? { ...$state.snapshot(this.doc), crop: noCrop() } : createDoc(cores[0].id);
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
    if (id === this.doc.core) return;
    this.visited[this.doc.core ?? ''] = $state.snapshot(this.doc);
    const { crop, adapt } = $state.snapshot(this.doc);
    this.doc = { ...(this.visited[id ?? ''] ?? createDoc(id)), crop, adapt };
    this.lockedVibes.clear();
    this.lockedLayers.clear();
    this.commit();
  }

  resetCore() {
    this.doc = createDoc(this.doc.core, $state.snapshot(this.doc));
    this.commit();
  }

  moveVibe(id: string, value: number) {
    setVibe(this.doc, id, value);
  }

  surprise() {
    if (!this.doc.core) this.chooseCore(cores[Math.floor(Math.random() * cores.length)].id);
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
  private renderThumbs() {
    clearTimeout(this.thumbTimer);
    if (!this.preview) return;
    const small = scalePhoto(this.preview, ...fit(this.preview, THUMB_SIDE));
    const waiting = ['', ...cores.map((c) => c.id)];
    const next = () => {
      const id = waiting.shift();
      if (id === undefined || !this.engine) return;
      const doc = createDoc(id || null, { crop: noCrop(), adapt: this.shownAdapt });
      this.thumbs = { ...this.thumbs, [id]: this.engine.thumbnail(small, this.stack(doc)) };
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
      const canvas = await engine.export(photoDrawer(photo.image, doc.crop, w, h), w, h, this.stack(doc), doc.intensity, { onProgress });
      download(await encode(canvas, format, quality), `${photo.name}-${doc.core ?? 'edited'}.${extensions[format]}`);
    } catch (e) {
      throw e instanceof PhotoError ? e : new PhotoError('This browser ran out of room for an image that large. Choose a smaller size.');
    }
  }
}

function fit(canvas: HTMLCanvasElement, side: number): [number, number] {
  const k = Math.min(1, side / Math.max(canvas.width, canvas.height));
  return [Math.max(1, Math.round(canvas.width * k)), Math.max(1, Math.round(canvas.height * k))];
}
