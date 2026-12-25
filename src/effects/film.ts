import type { EffectDef } from '../engine/types';
import { amount, color, range, seed, signed } from './define';

export const grain: EffectDef = {
  id: 'grain', name: 'Grain', group: 'Film',
  params: [
    amount('amount', 'Amount', 0.3),
    range('size', 'Size', 0.0016, 0.0006, 0.006, 1000, 1),
    amount('roughness', 'Roughness', 0.5),
    amount('color', 'Color', 0.2),
    signed('response', 'Shadows / highlights', -0.2),
    seed(1),
  ],
  shader: `
uniform float u_amount, u_size, u_roughness, u_color, u_response, u_seed;
vec3 effect(vec2 uv, vec3 c) {
  vec2 p = sq(uv) / u_size;
  // Pixels larger than a grain average several of them, so the visible strength drops.
  float seen = min(1.0, u_size / px());
  vec3 fine = noise3(p, u_seed) - 0.5;
  vec3 coarse = noise3(p * 0.43 + 31.0, u_seed + 5.0) - 0.5;
  vec3 n = mix(fine, coarse * 1.3, u_roughness * 0.6);
  n = mix(vec3(n.g), n, u_color);
  vec3 e = toS(c);
  float l = clamp(luma(e), 0.0, 1.0);
  float r = mix(1.0, u_response < 0.0 ? 1.0 - l : l, abs(u_response)) * (0.35 + 2.6 * l * (1.0 - l));
  return toL(e + n * u_amount * 0.6 * r * seen);
}`,
};

export const leak: EffectDef = {
  id: 'leak', name: 'Light leak', group: 'Film',
  params: [
    amount('amount', 'Amount', 0.5),
    range('size', 'Size', 0.35, 0.05, 1, 100),
    color('inner', 'Core color', '#ffb25a'),
    color('outer', 'Edge color', '#e0301e'),
    seed(3),
  ],
  shader: `
uniform float u_amount, u_size, u_seed; uniform vec3 u_inner, u_outer;
vec3 effect(vec2 uv, vec3 c) {
  vec3 h = hash3(ivec2(5, 9), u_seed);
  float along = h.x < 0.5 ? uv.y : uv.x;
  float edge = h.x < 0.25 ? uv.x : h.x < 0.5 ? 1.0 - uv.x : h.x < 0.75 ? uv.y : 1.0 - uv.y;
  float wave = fbm(vec2(along * 2.2, edge * 0.7) + h.yz * 20.0, u_seed);
  float band = exp(-pow((along - h.y) / (0.22 + h.z * 0.3), 2.0));
  float m = smoothstep(u_size * (0.4 + wave * 1.2), 0.0, edge) * band;
  return screenAdd(c, mix(toL(u_outer), toL(u_inner), smoothstep(0.35, 1.0, m)) * m * u_amount * 2.4);
}`,
};
