import type { EffectDef, Params } from '../engine/types';
import { compress, sensorNoise, sharpen } from './digital';
import { grain, leak } from './film';
import { bloom, halation, smear, softFocus } from './glow';
import { aberration, edgeBlur, flash, vignette } from './lens';
import { colorBalance, light, split } from './light';
import { stamp } from './stamp';
import { ghost, scanlines, signal, tracking } from './tape';

const all: EffectDef[] = [
  light, flash, colorBalance, split, bloom, softFocus, halation, vignette, aberration, edgeBlur,
  grain, leak, signal, ghost, scanlines, tracking, sensorNoise, smear, sharpen, compress, stamp,
];

export const effects: Record<string, EffectDef> = Object.fromEntries(all.map((e) => [e.id, e]));

export const defaultParams = (id: string): Params =>
  Object.fromEntries(effects[id].params.map((p) => [p.key, p.def]));
