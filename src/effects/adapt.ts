import type { EffectDef } from '../engine/types';
import { range } from './define';

/** Evens out the photo before a core is applied. Its values come from measureAdapt(). */
export const adapt: EffectDef = {
  id: 'adapt', name: 'Adapt', group: 'Light', hidden: true,
  params: [
    range('exposure', 'Exposure', 0, -3, 3), range('low', 'Black point', 0, 0, 1), range('high', 'White point', 1, 0, 1),
    range('red', 'Red', 1, 0, 4), range('blue', 'Blue', 1, 0, 4),
  ],
  shader: `
uniform float u_exposure, u_low, u_high, u_red, u_blue;
vec3 effect(vec2 uv, vec3 c) {
  vec3 g = vec3(u_red, 1.0, u_blue);
  c *= g / luma(g);
  float k = exp2(u_exposure);
  c = c * k / (1.0 + c * (k - 1.0)); // White stays white, however far the middle moves.
  return toL((toS(c) - u_low) / (u_high - u_low));
}`,
};
