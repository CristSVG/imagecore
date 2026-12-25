import { SvelteSet } from 'svelte/reactivity';
import { cores, findCore } from '../cores';
import { measureAdapt } from '../document/adapt';
import { croppedSize, noCrop, type Crop } from '../document/crop';
import { createDoc, mixLayers, newLayer, newLayerIndex, setVibe, surprise, type Doc, type PhotoSettings } from '../document/document';
import { withCrop } from '../document/recrop';
import { History } from '../document/history';
import { download, drawPhoto, encode, extensions, openPhoto, photoDrawer, PhotoError, scalePhoto, type ExportFormat, type Photo } from '../document/photo';
import { cleanName, freeKey, fromLook, LookError, lutsOf, picturesOf, toLook, type Look } from '../document/look';
import { effects } from '../effects';
import { frameStyles, framePresets } from '../effects/frame';
import { cubeText } from '../effects/grade';
import { findPicture, rememberPicture } from '../effects/pictures';
import { extendStroke, formatStrokes } from '../engine/brush';
import { LutError, parseCube, rememberLut, type Lut } from '../effects/lut';
import { Engine, type MixIn } from '../engine/engine';
import { findFrame, frameLayout } from '../engine/frame';
import { fitWithin } from '../engine/tiles';
import type { Layer, ParamValue } from '../engine/types';
import { BlockedError, clear, discard, fromStored, keep, loadAll, refreshed, toStored, type SavedEdit, type SavedLook, type SavedPhoto } from '../storage/library';
import { zip } from '../storage/zip';
import { lookFromFile, lookFromHash, lookToFile, lookToHash } from '../storage/share';

/** Helper textures are built at this size for both preview and export, so the two match. */
const PREVIEW_SIDE = 1600;
const THUMB_SIDE = 220;
const PICTURE_SIDE = 2048;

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
  /** The brush in hand, shared by every painted mask. */
  brush = $state({ size: 0.1, soft: 0.6, erase: false });
  /** The photo from last time, offered on the start screen. */
  last = $state.raw<{ photo: SavedPhoto; doc: Doc | null } | null>(null);
  pictureNames = $state.raw<Record<string, string>>({});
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
  /** Ties a stored edit to the stored photo it belongs to. */
  private token = '';
  private saveTimer = 0;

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
      this.adaptLayer = measure(this.preview);
      this.engine?.setSource(this.preview);
    }
    if (cut || doc.adapt !== this.shownAdapt) {
      this.shownAdapt = doc.adapt;
      this.renderThumbs();
    }
  }

  async open(file: Blob, name: string, resume: Doc | null = null) {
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
      if (resume) this.doc = resume;
      else this.doc = this.doc.layers.length ? { ...$state.snapshot(this.doc), crop: noCrop() } : createDoc(cores[0].id);
      this.history = new History(JSON.stringify(this.doc));
      this.updateHistory();
      this.requestRender();
      this.last = null;
      this.keepPhoto(file, name);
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
    const visited = this.visited[id ?? ''];
    this.doc = { ...(visited ? this.recrop(visited, crop) : this.pristine(id)), crop, adapt };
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
    this.doc = this.recrop($state.snapshot(this.doc) as Doc, crop);
    this.cropping = false;
    this.commit();
  }

  setParam(layer: number, key: string, value: ParamValue) {
    this.doc.layers[layer].params[key] = value;
  }

  private recrop = (doc: Doc, crop: Crop): Doc => (this.photo ? withCrop(doc, crop, this.photo) : { ...doc, crop });

  /** Picks a frame by its style, adding one if the look has none. -1 takes it off. */
  chooseFrame(style: number) {
    const at = this.doc.layers.findIndex((l) => l.effect === 'frame');
    if (style < 0) {
      if (at >= 0) this.doc.layers[at].on = false;
    } else {
      const preset = { ...framePresets[style], style };
      if (at < 0) {
        const layer = newLayer('frame', freeKey('frame', new Set(this.start.layers.map((l) => l.key))));
        this.doc.layers.push({ ...layer, params: { ...layer.params, ...preset } });
      } else {
        this.doc.layers[at].on = true;
        // Coming back to the look's own frame brings its own settings back too.
        const own = this.start.layers.find((l) => l.key === this.doc.layers[at].key)?.params;
        Object.assign(this.doc.layers[at].params, own?.style === style ? own : preset);
      }
    }
    this.commit();
  }
  frameNames = frameStyles;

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

  /** Starts a brush stroke, or carries on with it. */
  paint(x: number, y: number, first: boolean) {
    const params = this.shownMask?.params;
    if (!params) return;
    const text = String(params.strokes);
    if (first) params.strokes = [text, formatStrokes([{ ...this.brush, points: [[x, y]] }])].filter(Boolean).join(';');
    else params.strokes = extendStroke(text, x, y, this.photoSize.w / this.photoSize.h);
  }

  /** Loads what the user kept, then a look carried by the address, if any. */
  async load() {
    try {
      const [saved, luts, pictures, session] = await Promise.all([loadAll('looks'), loadAll('luts'), loadAll('pictures'), loadAll('session')]);
      this.addLuts(luts);
      this.saved = saved.flatMap((s) => readable(() => ({ ...s, look: refreshed(s.look) })) ?? []).sort((a, b) => b.saved - a.saved);
      const photo = session.find((s): s is SavedPhoto => s.id === 'photo');
      const edit = session.find((s): s is SavedEdit => s.id === 'edit' && s.token === photo?.token);
      if (photo && !this.photo) this.last = { photo, doc: edit ? readable(() => this.revive(edit.doc)) : null };

      const used = new Set([...saved.map((s) => s.look), ...(edit ? [edit.doc] : [])].flatMap(picturesOf));
      for (const p of pictures) {
        if (used.has(p.id)) await this.addPicture(p.id, p.name, fromStored(p));
        else await discard('pictures', p.id);
      }
      this.renderThumbs();
    } catch (e) {
      // Storage can be off, such as in a private window. Saving will say so.
      if (e instanceof BlockedError) this.message = 'Close other Imagecore tabs and reload to see your saved looks.';
    }
    await this.openLink();
  }

  /** Brings a stored edit up to date with the settings of this version. */
  private revive(doc: Doc): Doc {
    if (!doc.layers.length) return doc;
    const known = this.saved.some((s) => s.id === doc.look) || findCore(doc.look);
    return { ...fromLook(refreshed({ ...doc, name: '' }), known ? doc.look : doc.core), crop: doc.crop, adapt: doc.adapt };
  }

  /** Reopens the photo from last time. A look that arrived by link wins over the old edit. */
  async resume() {
    if (!this.last) return;
    const { photo, doc } = this.last;
    await this.open(fromStored(photo), photo.name, this.doc.layers.length ? null : doc);
  }

  async forget() {
    try {
      // Only then does it say so: a reload before this is done would bring the photo back.
      await clear('session');
      this.last = null;
    } catch {
      this.message = 'This browser would not delete the photo. Clear this site\'s data in its settings instead.';
    }
  }

  private async keepPhoto(blob: Blob, name: string) {
    const token = (this.token = crypto.randomUUID());
    try {
      const stored = await toStored(blob);
      if (token !== this.token) return; // Another photo was opened meanwhile.
      await keep('session', { id: 'photo', token, name, ...stored });
      this.keepEdit();
    } catch {
      if (token === this.token) this.token = ''; // No room for it. Editing works as usual, it just is not kept.
    }
  }

  private keepEdit() {
    clearTimeout(this.saveTimer);
    if (!this.token) return;
    this.saveTimer = window.setTimeout(() => this.keepNow(), 400);
  }

  /** Also called as the page is hidden, which may be the last chance. */
  keepNow() {
    clearTimeout(this.saveTimer);
    if (!this.token || !this.photo) return;
    keep('session', { id: 'edit', token: this.token, doc: $state.snapshot(this.doc) as Doc }).catch(() => {});
  }

  private async addPicture(id: string, name: string, blob: Blob) {
    const image = await createImageBitmap(blob, { imageOrientation: 'from-image' });
    const { w, h } = fitWithin(image.width, image.height, PICTURE_SIDE);
    const canvas = scalePhoto(image, w, h);
    image.close();
    rememberPicture({ id, name, canvas });
    this.pictureNames = { ...this.pictureNames, [id]: name };
    this.engine?.invalidate();
    return canvas;
  }

  /** Loads a second photo and returns its id, or null after explaining why it failed. */
  async readPicture(file: File): Promise<string | null> {
    const id = `pic-${crypto.randomUUID()}`;
    try {
      const photo = await openPhoto(file, file.name);
      photo.image.close();
      const canvas = await this.addPicture(id, photo.name, file);
      keep('pictures', { id, name: photo.name, ...await toStored(await encode(canvas, 'image/jpeg', 0.92)) }).catch(() => {});
      return id;
    } catch (e) {
      this.message = e instanceof PhotoError ? e.message : 'That photo could not be opened.';
      return null;
    }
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
    download(lookToFile(toLook($state.snapshot(this.doc) as Doc, clean)), `${fileName(clean)}.imagecore.json`);
  }

  usesLut = $derived(lutsOf(this.doc).length > 0);
  usesPicture = $derived(picturesOf(this.doc).some((id) => findPicture(id)));
  private colorLayers = (layers: Layer[]) => layers.filter((l) => effects[l.effect].colorOnly && !l.mask);
  hasColors = $derived(this.colorLayers([...this.doc.layers, ...(this.doc.mix?.layers ?? [])]).some((l) => l.on && l.opacity > 0));

  /** Saves the color part of the look for other editors. */
  downloadLut(name: string) {
    if (!this.engine) return;
    const doc = $state.snapshot(this.doc) as Doc;
    const size = 33, clean = cleanName(name);
    const plain = this.engine.colorTable([], size);
    const look = this.engine.colorTable(this.colorLayers(doc.layers), size);
    const other = doc.mix && this.engine.colorTable(this.colorLayers(doc.mix.layers), size);
    const table = look.map((v, i) => {
      const mixed = other ? v + (other[i] - v) * doc.mix!.amount : v;
      return plain[i] + (mixed - plain[i]) * doc.intensity;
    });
    download(new Blob([cubeText(clean, size, table)], { type: 'text/plain' }), `${fileName(clean)}.cube`);
  }

  /** Ends one edit. A slider drag is many changes and one commit. */
  commit() {
    this.history.commit(JSON.stringify(this.doc));
    this.updateHistory();
    this.keepEdit();
  }

  undo() { this.restore(this.history.undo()); }
  redo() { this.restore(this.history.redo()); }

  private restore(state: string | null) {
    if (state) this.doc = JSON.parse(state);
    this.updateHistory();
    this.keepEdit();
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
  exportSize(side: number, photo: Photo = this.photo!, crop = this.doc.crop) {
    const full = croppedSize(crop, photo.w, photo.h);
    const params = findFrame(this.doc.layers)?.params;
    const whole = frameLayout(params, full.w, full.h);
    const k = side ? Math.min(1, side / Math.max(whole.w, whole.h)) : 1;
    const inner = { w: Math.max(1, Math.round(full.w * k)), h: Math.max(1, Math.round(full.h * k)) };
    return { photo: inner, whole: frameLayout(params, inner.w, inner.h) };
  }

  private exportName = (doc: Doc) => (this.isSaved ? fileName(this.nameOf(doc.look)) : doc.core ?? 'edited');

  async exportPhoto({ side, format, quality }: ExportSettings, onProgress: (done: number) => void) {
    const { photo, engine } = this;
    if (!photo || !engine) throw new PhotoError('Open a photo first.');
    const doc = $state.snapshot(this.doc) as Doc;
    const { w, h } = this.exportSize(side).photo;
    try {
      const canvas = await engine.export(photoDrawer(photo.image, doc.crop, w, h), w, h, this.stack(doc), doc.intensity, { onProgress, mix: this.mixIn(doc) });
      download(await encode(canvas, format, quality), `${photo.name}-${this.exportName(doc)}.${extensions[format]}`);
    } catch (e) {
      throw e instanceof PhotoError ? e : new PhotoError('This browser ran out of room for an image that large. Choose a smaller size.');
    }
  }

  /** Gives this look to many photos and saves them as one ZIP. The crop belongs to the open photo, so
   *  the others keep their own shape. Returns the names of photos that failed. */
  async exportMany(files: File[], { side, format, quality }: ExportSettings, onProgress: (done: number) => void, stopped: () => boolean): Promise<string[]> {
    const doc = $state.snapshot(this.doc) as Doc;
    const engine = new Engine(document.createElement('canvas')); // Its own, so the open photo is left alone.
    const results: Array<{ name: string; blob: Blob }> = [], failed: string[] = [], used = new Set<string>();
    try {
      for (const [i, file] of files.entries()) {
        if (stopped()) return [];
        onProgress(i / files.length);
        let photo: Photo | null = null;
        try {
          photo = await openPhoto(file, file.name);
          const { w, h } = this.exportSize(side, photo, noCrop()).photo;
          const small = fitWithin(photo.w, photo.h, PREVIEW_SIDE);
          const preview = scalePhoto(photo.image, small.w, small.h);
          engine.setSource(preview);
          const adapt = doc.adapt && doc.core ? [measure(preview)] : [];
          const canvas = await engine.export(photoDrawer(photo.image, noCrop(), w, h), w, h, [...adapt, ...doc.layers], doc.intensity, {
            mix: doc.mix && { layers: [...adapt, ...mixLayers(doc)], amount: doc.mix.amount },
            onProgress: (p) => onProgress((i + p) / files.length),
          });
          const name = freeKey(`${photo.name}-${this.exportName(doc)}`, used);
          used.add(name);
          results.push({ name: `${name}.${extensions[format]}`, blob: await encode(canvas, format, quality) });
        } catch {
          failed.push(file.name);
        } finally {
          photo?.image.close();
        }
      }
    } finally {
      engine.dispose();
    }
    if (stopped()) return [];
    if (!results.length) throw new PhotoError('None of those photos could be exported. Try a smaller size, or JPEG photos.');
    try {
      download(await zip(results), `imagecore-${this.exportName(doc)}.zip`);
    } catch {
      throw new PhotoError('Those photos are too large for one ZIP file. Export fewer at a time, or choose a smaller size.');
    }
    return failed;
  }
}

export type ExportSettings = { side: number; format: ExportFormat; quality: number };

const fileName = (name: string) => name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'look';

function readable<T>(read: () => T): T | null {
  try {
    return read();
  } catch {
    return null; // One damaged entry should not hide the rest.
  }
}

function measure(preview: HTMLCanvasElement): Layer {
  const small = scalePhoto(preview, ...fit(preview, 128));
  return measureAdapt(small.getContext('2d')!.getImageData(0, 0, small.width, small.height).data);
}

function fit(canvas: HTMLCanvasElement, side: number): [number, number] {
  const k = Math.min(1, side / Math.max(canvas.width, canvas.height));
  return [Math.max(1, Math.round(canvas.width * k)), Math.max(1, Math.round(canvas.height * k))];
}
