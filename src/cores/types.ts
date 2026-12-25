import type { ParamValue } from '../engine/types';

/** Moves one setting: `low` at 0, the recipe's own value at 50, `high` at 100. */
export type Drive = { layer: string; param: string; low: number; high: number };
export type Vibe = { id: string; label: string; drives: Drive[] };
export type RecipeLayer = {
  /** Defaults to the effect id. Needed when a recipe uses an effect twice. */
  key?: string;
  effect: string;
  /** False for extras the core offers but does not start with. */
  on?: boolean;
  opacity?: number;
  params?: Record<string, ParamValue>;
};
export type Core = {
  id: string;
  name: string;
  family: 'Ethereal' | 'Nostalgic';
  /** One line on what the core does to a photo. */
  about: string;
  layers: RecipeLayer[];
  vibes: Vibe[];
};

export const drive = (layer: string, param: string, low: number, high: number): Drive => ({ layer, param, low, high });
