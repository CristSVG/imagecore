import type { EffectDef, Params } from '../engine/types';
import { adapt } from './adapt';
import { clarity, echo, haze } from './air';
import { compress, depth, pixelArt, sensorNoise, sharpen } from './digital';
import { develop, dust, dyeFade, grain, leak } from './film';
import { frame } from './frame';
import { bloom, halation, smear, softFocus } from './glow';
import { aberration, edgeBlur, flash, vignette } from './lens';
import { colorBalance, light, split } from './light';
import { curves, hsl, lut, wheels } from './grade';
import { double } from './double';
import { gradientMap, mixer } from './mix';
import { bokeh, caustics, rays } from './scene';
import { bubbles, flare, gloss, iridescence, sparkle } from './shine';
import { stamp } from './stamp';
import { ghost, scanlines, signal, tracking } from './tape';

const all: EffectDef[] = [
  light, flash, rays, double, colorBalance, split, gradientMap, mixer, curves, wheels, hsl, lut, bloom, softFocus, halation, vignette, aberration, edgeBlur,
  grain, leak, dyeFade, dust, develop, clarity, haze, echo, sparkle, iridescence, flare, bubbles, bokeh, caustics, gloss, signal, ghost, scanlines, tracking, sensorNoise, smear, sharpen, compress, depth, pixelArt, stamp, frame, adapt,
];

export const effects: Record<string, EffectDef> = Object.fromEntries(all.map((e) => [e.id, e]));

export const defaultParams = (id: string): Params =>
  Object.fromEntries(effects[id].params.map((p) => [p.key, p.def]));
