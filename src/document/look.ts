import { findCore } from '../cores';
import { effects } from '../effects';
import { blendModes } from '../engine/blend';
import { maskTypes, type Mask, type MaskType } from '../engine/masks';
import type { Layer, ParamDef, Params } from '../engine/types';
import { createDoc, type Doc, type PhotoSettings } from './document';
import { cleanParams, isObject } from './values';

/** A finished style: an edit without anything that belongs to one photo. This is what gets saved and shared. */
export type Look = { name: string } & Pick<Doc, 'core' | 'intensity' | 'vibes' | 'layers' | 'mix'>;

export const NAME_LENGTH = 40;
const VERSION = 1;
const MAX_LAYERS = 60;

export class LookError extends Error {}

export const toLook = ({ core, intensity, vibes, layers, mix }: Doc, name: string): Look =>
  structuredClone({ name, core, intensity, vibes, layers, mix });

/** `id` is where the look lives: a saved look, or the core it grew from. */
export const fromLook = (look: Look, id: string | null, photo?: PhotoSettings): Doc => {
  const { core, intensity, vibes, layers, mix } = structuredClone(look);
  return { ...createDoc(core, photo), look: id, intensity, vibes, layers, mix };
};

const differing = (defs: ParamDef[], params: Params) =>
  Object.fromEntries(defs.filter((p) => p.type !== 'picture' && params[p.key] !== p.def).map((p) => [p.key, params[p.key]]));

const packLayer = ({ key, effect, on, opacity, blend, mask, params }: Layer) => ({
  key, effect,
  ...(on ? {} : { on }),
  ...(opacity === 1 ? {} : { opacity }),
  ...(blend === 'normal' ? {} : { blend }),
  ...(mask ? { mask: { ...mask, params: differing(maskTypes[mask.type].params, mask.params) } } : {}),
  params: differing(effects[effect].params, params),
});

/** Plain data for a link or a file. Second photos are left out, and settings at their default are left out to keep links short. */
export const packLook = (look: Look) => ({
  app: 'imagecore', version: VERSION, ...look,
  layers: look.layers.map(packLayer),
  mix: look.mix && { ...look.mix, layers: look.mix.layers.map(packLayer) },
});

const clean01 = (value: unknown, otherwise: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : otherwise;

function readMask(value: unknown): Mask | null {
  if (!isObject(value) || !Object.hasOwn(maskTypes, String(value.type))) return null;
  const type = value.type as MaskType;
  return { type, invert: value.invert === true, params: cleanParams(maskTypes[type].params, value.params) };
}

function readLayers(value: unknown): Layer[] {
  if (!Array.isArray(value)) return [];
  const used = new Set<string>();
  return value.slice(0, MAX_LAYERS).flatMap((l): Layer[] => {
    if (!isObject(l) || !Object.hasOwn(effects, String(l.effect))) return [];
    const def = effects[String(l.effect)];
    if (def.hidden) return [];
    const key = typeof l.key === 'string' && /^[\w-]{1,40}$/.test(l.key) && !used.has(l.key) ? l.key : freeKey(def.id, used);
    used.add(key);
    return [{
      key, effect: def.id, on: l.on !== false, opacity: clean01(l.opacity, 1),
      blend: blendModes.find((b) => b === l.blend) ?? 'normal',
      mask: def.frame ? null : readMask(l.mask),
      params: cleanParams(def.params, l.params),
    }];
  });
}

export function freeKey(effect: string, used: ReadonlySet<string>): string {
  let key = effect;
  for (let n = 2; used.has(key); n++) key = `${effect}-${n}`;
  return key;
}

export const cleanName = (value: unknown) =>
  (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, NAME_LENGTH) : '') || 'Untitled';

/** Reads a look from outside. It can hold anything, so every part is checked and rebuilt. */
export function readLook(value: unknown): Look {
  if (!isObject(value) || value.app !== 'imagecore') throw new LookError('That is not an Imagecore look.');
  if (Number(value.version) > VERSION) throw new LookError('That look was made with a newer version of Imagecore. Reload the page and try again.');
  const core = typeof value.core === 'string' ? findCore(value.core) : null;
  const vibes = isObject(value.vibes) ? value.vibes : {};
  const mix = isObject(value.mix) ? value.mix : null;
  const layers = readLayers(value.layers);
  if (!layers.length) throw new LookError('That look is empty or damaged.');
  return {
    name: cleanName(value.name),
    core: core?.id ?? null,
    intensity: clean01(value.intensity, 1),
    vibes: Object.fromEntries((core?.vibes ?? []).map((v) => [v.id, clean01(vibes[v.id], 0.5)])),
    layers,
    mix: mix && { name: cleanName(mix.name), look: typeof mix.look === 'string' ? mix.look.slice(0, 60) : '', amount: clean01(mix.amount, 0.5), layers: readLayers(mix.layers) },
  };
}

const settingsOf = (look: Pick<Look, 'layers' | 'mix'>, effect: string, key: string): string[] => [
  ...new Set([...look.layers, ...(look.mix?.layers ?? [])].filter((l) => l.effect === effect).map((l) => String(l.params[key])).filter(Boolean)),
];
/** The color tables a look uses. */
export const lutsOf = (look: Pick<Look, 'layers' | 'mix'>) => settingsOf(look, 'lut', 'table');
/** The second photos a look uses. */
export const picturesOf = (look: Pick<Look, 'layers' | 'mix'>) => settingsOf(look, 'double', 'picture');
