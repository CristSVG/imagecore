import type { ChoiceParam, ColorParam, RangeParam, SeedParam, TextParam } from '../engine/types';

/** A 0..1 style amount, shown as 0..100. */
export const amount = (key: string, label: string, def = 0, min = 0, max = 1): RangeParam =>
  ({ key, label, type: 'range', min, max, def, show: 100, digits: 0 });

/** An amount that goes both ways, shown as -100..100. */
export const signed = (key: string, label: string, def = 0): RangeParam => amount(key, label, def, -1, 1);

export const range = (
  key: string, label: string, def: number, min: number, max: number, show = 1, digits = 0,
): RangeParam => ({ key, label, type: 'range', min, max, def, show, digits });

export const color = (key: string, label: string, def: string): ColorParam => ({ key, label, type: 'color', def });
export const choice = (key: string, label: string, options: string[], def = 0): ChoiceParam =>
  ({ key, label, type: 'choice', options, def });
export const text = (key: string, label: string, def: string, maxLength = 32): TextParam =>
  ({ key, label, type: 'text', def, maxLength });
export const seed = (def = 1): SeedParam => ({ key: 'seed', label: 'Pattern', type: 'seed', def });
