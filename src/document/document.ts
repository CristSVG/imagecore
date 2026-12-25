import { noCrop, type Crop } from './crop';
import { findCore, type Core } from '../cores';
import type { RecipeLayer } from '../cores/types';
import { defaultParams, effects } from '../effects';
import type { Layer, ParamValue } from '../engine/types';
import { cleanValue } from './values';

/** A second look laid over this one. Its layers are copied in, so later changes to it do not reach here. */
export type Mix = { look: string; name: string; amount: number; layers: Layer[] };

/** Everything about an edit except the photo itself. Plain JSON. */
export type Doc = {
  version: 1;
  /** The core this grew from, whose sliders it has. */
  core: string | null;
  /** What is picked in the strip: a core, a saved look, or nothing. */
  look: string | null;
  /** 0..1, how much of the finished look replaces the original. */
  intensity: number;
  /** 0..1 per vibe; 0.5 is the recipe as written. */
  vibes: Record<string, number>;
  layers: Layer[];
  mix: Mix | null;
  crop: Crop;
  /** Even out the photo's exposure and white balance before the core. */
  adapt: boolean;
};

const keyOf = (l: RecipeLayer) => l.key ?? l.effect;

const toLayer = (l: RecipeLayer): Layer => ({
  key: keyOf(l),
  effect: l.effect,
  on: l.on ?? true,
  opacity: l.opacity ?? 1,
  blend: 'normal',
  mask: null,
  params: { ...defaultParams(l.effect), ...l.params },
});

/** What belongs to the photo and not to the core, so it stays when the core changes. */
export type PhotoSettings = Pick<Doc, 'crop' | 'adapt'>;

export function createDoc(coreId: string | null, photo: PhotoSettings = { crop: noCrop(), adapt: true }): Doc {
  const core = findCore(coreId);
  return {
    version: 1,
    core: core?.id ?? null,
    look: core?.id ?? null,
    intensity: 1,
    vibes: Object.fromEntries((core?.vibes ?? []).map((v) => [v.id, 0.5])),
    layers: (core?.layers ?? []).map(toLayer),
    mix: null,
    crop: { ...photo.crop },
    adapt: photo.adapt,
  };
}

const isFinish = (l: Layer) => !!(effects[l.effect].overlay || effects[l.effect].frame);

/** The second look as it is drawn: its own text and frame left out and this look's text put on,
 *  so the text stays solid however the two are mixed. */
export const mixLayers = (doc: Pick<Doc, 'layers' | 'mix'>): Layer[] => [
  ...(doc.mix?.layers ?? []).filter((l) => !isFinish(l)),
  ...doc.layers.filter((l) => effects[l.effect].overlay),
];

/** Where a new effect goes: last, but under any text or frame that ends the stack. */
export function newLayerIndex(layers: Layer[]): number {
  let index = layers.length;
  while (index > 0 && isFinish(layers[index - 1])) index--;
  return index;
}

export const newLayer = (effect: string, key: string): Layer =>
  ({ key, effect, on: true, opacity: 1, blend: effects[effect].blend ?? 'normal', mask: null, params: defaultParams(effect) });

/** The value a setting has in the untouched core. */
function recipeValue(core: Core, layerKey: string, param: string): ParamValue {
  const layer = core.layers.find((l) => keyOf(l) === layerKey)!;
  return layer.params?.[param] ?? defaultParams(layer.effect)[param];
}

/** Moves a vibe, which rewrites the settings it drives, including any edited by hand. */
export function setVibe(doc: Doc, vibeId: string, value: number, locked: ReadonlySet<string> = new Set()) {
  const core = findCore(doc.core);
  const vibe = core?.vibes.find((v) => v.id === vibeId);
  if (!core || !vibe) return;
  doc.vibes[vibeId] = value;
  for (const d of vibe.drives) {
    const layer = doc.layers.find((l) => l.key === d.layer);
    if (!layer || locked.has(d.layer)) continue;
    const base = Number(recipeValue(core, d.layer, d.param));
    layer.params[d.param] = value < 0.5
      ? d.low + (base - d.low) * value * 2
      : base + (d.high - base) * (value - 0.5) * 2;
  }
}

/** Turns a color's hue, keeping how light and how strong it is. */
export function turnHue(hex: string, degrees: number): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), c = max - min;
  if (c === 0) return hex;
  const sector = max === r ? (g - b) / c : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
  const h = (((sector * 60 + degrees) % 360) + 360) % 360;
  const channel = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round((max - c * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, '0');
  };
  return `#${channel(5)}${channel(3)}${channel(1)}`;
}

/** New positions for the core's sliders, new random patterns and nearby colors. Leaves locked
 *  sliders and layers, text, frames and the overall intensity as they are. */
export function surprise(doc: Doc, locked: { vibes: ReadonlySet<string>; layers: ReadonlySet<string> }, random = Math.random) {
  for (const id of Object.keys(doc.vibes)) {
    // The average of two draws favors the middle, and the ends are left out: bold, not broken.
    if (!locked.vibes.has(id)) setVibe(doc, id, 0.1 + 0.8 * ((random() + random()) / 2), locked.layers);
  }
  const turn = (random() - 0.5) * 60;
  for (const layer of doc.layers) {
    const def = effects[layer.effect];
    if (locked.layers.has(layer.key) || def.overlay || def.frame) continue;
    for (const p of def.params) {
      if (p.type === 'seed') layer.params[p.key] = Math.floor(random() * 10000);
      if (p.type === 'color') layer.params[p.key] = turnHue(String(layer.params[p.key]), turn);
    }
  }
}

/** Lists what is wrong with a core, for the tests that guard recipes. */
export function coreProblems(core: Core): string[] {
  const problems: string[] = [];
  const keys = core.layers.map(keyOf);
  if (new Set(keys).size !== keys.length) problems.push('two layers share a key');
  const inRange = (effect: string, key: string, value: ParamValue, where: string) => {
    const def = effects[effect]?.params.find((p) => p.key === key);
    if (!def) problems.push(`${where}: no setting "${key}" on "${effect}"`);
    else if (cleanValue(def, value) !== value) problems.push(`${where}: ${value} is not allowed`);
  };
  for (const l of core.layers) {
    if (!effects[l.effect]) problems.push(`unknown effect "${l.effect}"`);
    for (const [k, v] of Object.entries(l.params ?? {})) inRange(l.effect, k, v, `${keyOf(l)}.${k}`);
  }
  for (const v of core.vibes) {
    for (const d of v.drives) {
      const layer = core.layers.find((l) => keyOf(l) === d.layer);
      if (!layer) { problems.push(`${v.id}: no layer "${d.layer}"`); continue; }
      inRange(layer.effect, d.param, d.low, `${v.id} low`);
      inRange(layer.effect, d.param, d.high, `${v.id} high`);
    }
  }
  return problems;
}
