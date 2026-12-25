import type { EffectDef, RangeParam } from '../engine/types';
import { amount, color } from './define';

const from = (key: string, label: string, section: string, def: number): RangeParam => ({ ...amount(key, label, def, -2, 2), section });
const row = (key: string, name: string, own: number) =>
  ['Red', 'Green', 'Blue'].map((source, i) => from(`${key}${source}`, `${source} light`, `${name} comes from`, i === own ? 1 : 0));

/** How much of each kind of light ends up in each color. Equal rows make black and white. */
export const mixer: EffectDef = {
  id: 'mixer', name: 'Channel mixer', group: 'Color', colorOnly: true,
  params: [...row('red', 'Red', 0), ...row('green', 'Green', 1), ...row('blue', 'Blue', 2)],
  shader: `
uniform float u_redRed, u_redGreen, u_redBlue, u_greenRed, u_greenGreen, u_greenBlue, u_blueRed, u_blueGreen, u_blueBlue;
vec3 effect(vec2 uv, vec3 c) {
  return max(vec3(dot(c, vec3(u_redRed, u_redGreen, u_redBlue)), dot(c, vec3(u_greenRed, u_greenGreen, u_greenBlue)), dot(c, vec3(u_blueRed, u_blueGreen, u_blueBlue))), 0.0);
}`,
};

export const gradientMap: EffectDef = {
  id: 'gradientMap', name: 'Gradient map', group: 'Color', colorOnly: true,
  params: [
    amount('amount', 'Amount', 0.6),
    color('dark', 'Dark color', '#1b1440'),
    color('mid', 'Middle color', '#c8508c'),
    color('bright', 'Bright color', '#ffe9b8'),
    amount('middle', 'Middle point', 0.5, 0.1, 0.9),
  ],
  shader: `
uniform float u_amount, u_middle; uniform vec3 u_dark, u_mid, u_bright;
vec3 effect(vec2 uv, vec3 c) {
  vec3 e = toS(c);
  float l = clamp(toS(vec3(luma(c))).r, 0.0, 1.0);
  vec3 g = l < u_middle ? mix(u_dark, u_mid, l / u_middle) : mix(u_mid, u_bright, (l - u_middle) / (1.0 - u_middle));
  return toL(mix(e, g, u_amount));
}`,
};
