import { findCore, type Core } from '../cores';
import type { RecipeLayer } from '../cores/types';
import { defaultParams, effects } from '../effects';
import type { Layer, ParamValue } from '../engine/types';

/** Everything about an edit except the photo itself. Plain JSON. */
export type Doc = {
  version: 1;
  core: string | null;
  /** 0..1, how much of the finished look replaces the original. */
  intensity: number;
  /** 0..1 per vibe; 0.5 is the recipe as written. */
  vibes: Record<string, number>;
  layers: Layer[];
};

const keyOf = (l: RecipeLayer) => l.key ?? l.effect;

const toLayer = (l: RecipeLayer): Layer => ({
  key: keyOf(l),
  effect: l.effect,
  on: true,
  opacity: l.opacity ?? 1,
  params: { ...defaultParams(l.effect), ...l.params },
});

export function createDoc(coreId: string | null): Doc {
  const core = findCore(coreId);
  return {
    version: 1,
    core: core?.id ?? null,
    intensity: 1,
    vibes: Object.fromEntries((core?.vibes ?? []).map((v) => [v.id, 0.5])),
    layers: (core?.layers ?? []).map(toLayer),
  };
}

/** The value a setting has in the untouched core. */
export function recipeValue(core: Core, layerKey: string, param: string): ParamValue {
  const layer = core.layers.find((l) => keyOf(l) === layerKey)!;
  return layer.params?.[param] ?? defaultParams(layer.effect)[param];
}

/** Moves a vibe, which rewrites the settings it drives, including any edited by hand. */
export function setVibe(doc: Doc, vibeId: string, value: number) {
  const core = findCore(doc.core);
  const vibe = core?.vibes.find((v) => v.id === vibeId);
  if (!core || !vibe) return;
  doc.vibes[vibeId] = value;
  for (const d of vibe.drives) {
    const layer = doc.layers.find((l) => l.key === d.layer);
    if (!layer) continue;
    const base = Number(recipeValue(core, d.layer, d.param));
    layer.params[d.param] = value < 0.5
      ? d.low + (base - d.low) * value * 2
      : base + (d.high - base) * (value - 0.5) * 2;
  }
}

/** Lists what is wrong with a core, for the tests that guard recipes. */
export function coreProblems(core: Core): string[] {
  const problems: string[] = [];
  const keys = core.layers.map(keyOf);
  if (new Set(keys).size !== keys.length) problems.push('two layers share a key');
  const inRange = (effect: string, key: string, value: ParamValue, where: string) => {
    const def = effects[effect]?.params.find((p) => p.key === key);
    if (!def) return problems.push(`${where}: no setting "${key}" on "${effect}"`);
    if (def.type === 'range' && !(Number(value) >= def.min && Number(value) <= def.max)) problems.push(`${where}: ${value} is out of range`);
    if (def.type === 'color' && !/^#[0-9a-f]{6}$/i.test(String(value))) problems.push(`${where}: ${value} is not a color`);
    if (def.type === 'choice' && !def.options[Number(value)]) problems.push(`${where}: no option ${value}`);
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
