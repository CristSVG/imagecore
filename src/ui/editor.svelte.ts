import { cores } from '../cores';
import { createDoc, setVibe, type Doc } from '../document/document';
import { History } from '../document/history';
import { download, encode, extensions, fitPhoto, openPhoto, PhotoError, scalePhoto, type ExportFormat, type Photo } from '../document/photo';
import { Engine } from '../engine/engine';
import type { ParamValue } from '../engine/types';

/** Helper textures are built at this size for both preview and export, so the two match. */
const PREVIEW_SIDE = 1600;
const THUMB_SIDE = 220;

export class Editor {
  doc = $state<Doc>(createDoc(null));
  photo = $state.raw<Photo | null>(null);
  size = $state.raw({ w: 0, h: 0 });
  thumbs = $state.raw<Record<string, ImageData>>({});
  comparing = $state(false);
  splitOn = $state(false);
  split = $state(0.5);
  canUndo = $state(false);
  canRedo = $state(false);
  opening = $state(false);
  message = $state('');
  unsupported = $state(false);

  private engine: Engine | null = null;
  private preview: HTMLCanvasElement | null = null;
  private history = new History(JSON.stringify(createDoc(null)));
  /** Edits made to each core this session, so trying another core does not lose them. */
  private visited: Record<string, Doc> = {};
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
      this.engine?.render($state.snapshot(this.doc).layers, {
        intensity: this.comparing ? 0 : this.doc.intensity,
        split: this.splitOn && !this.comparing ? this.split : 0,
      });
    });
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
      this.preview = fitPhoto(photo, PREVIEW_SIDE);
      this.size = { w: this.preview.width, h: this.preview.height };
      this.engine?.setSource(this.preview);
      if (!this.doc.core) this.chooseCore(cores[0].id);
      this.requestRender();
      this.renderThumbs();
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
    this.doc = this.visited[id ?? ''] ?? createDoc(id);
    this.commit();
  }

  resetCore() {
    this.doc = createDoc(this.doc.core);
    this.commit();
  }

  moveVibe(id: string, value: number) {
    setVibe(this.doc, id, value);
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

  private renderThumbs() {
    if (!this.engine || !this.photo || !this.preview) return;
    const small = scalePhoto(this.preview, ...fit(this.preview, THUMB_SIDE));
    const thumbs: Record<string, ImageData> = {};
    for (const id of ['', ...cores.map((c) => c.id)]) thumbs[id] = this.engine.thumbnail(small, createDoc(id || null).layers);
    this.thumbs = thumbs;
  }

  async exportPhoto(w: number, h: number, format: ExportFormat, quality: number, onProgress: (done: number) => void) {
    const { photo, engine } = this;
    if (!photo || !engine) throw new PhotoError('Open a photo first.');
    const doc = $state.snapshot(this.doc);
    const image = w === photo.w ? photo.image : scalePhoto(photo.image, w, h);
    try {
      const canvas = await engine.export(image, w, h, doc.layers, doc.intensity, { onProgress });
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
