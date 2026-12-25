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

export const dyeFade: EffectDef = {
  id: 'dyeFade', name: 'Dye fade', group: 'Film', colorOnly: true,
  params: [
    amount('cyan', 'Cyan loss', 0.4),
    amount('magenta', 'Magenta loss', 0.1),
    amount('yellow', 'Yellow loss', 0.2),
    amount('stain', 'Paper stain', 0.3),
  ],
  shader: `
uniform float u_cyan, u_magenta, u_yellow, u_stain;
vec3 effect(vec2 uv, vec3 c) {
  // A print is three dyes on paper. Losing one lets its opposite color through, mostly in the darks.
  vec3 dye = -log(clamp(toS(c), 0.004, 1.0));
  dye *= 1.0 - vec3(u_cyan, u_magenta, u_yellow) * 0.65;
  vec3 e = exp(-dye) * mix(vec3(1.0), vec3(1.0, 0.94, 0.78), u_stain);
  return toL(e);
}`,
};

export const dust: EffectDef = {
  id: 'dust', name: 'Dust and scratches', group: 'Film',
  params: [
    amount('dust', 'Dust', 0.4),
    amount('hairs', 'Hairs', 0.3),
    amount('scratches', 'Scratches', 0.3),
    amount('dark', 'Dark specks', 0.3),
    seed(7),
  ],
  shader: `
uniform float u_dust, u_hairs, u_scratches, u_dark, u_seed;
vec3 effect(vec2 uv, vec3 c) {
  vec2 p = sq(uv); vec3 e = toS(c);
  float mark = 0.0, aa = px();
  float thin = min(1.0, 0.0014 / aa); // A line thinner than a pixel is fainter, not wider.
  for (int layer = 0; layer < 2; layer++) {
    float cells = layer == 0 ? 14.0 : 38.0;
    vec2 g = p * cells; ivec2 cell = ivec2(floor(g));
    vec3 h = hash3(cell, u_seed + float(layer)), k = hash3(cell + 500, u_seed);
    if (h.z < u_dust * 0.5) {
      vec2 d = (fract(g) - 0.25 - h.xy * 0.5) / cells;
      d.y *= 1.0 + k.x * 2.0;
      float r = (0.0008 + 0.0024 * k.y * k.y) * (layer == 0 ? 1.4 : 0.8);
      float s = smoothstep(r + aa, r - aa * 0.5, length(d) + (noise3(p * 700.0, 2.0).x - 0.5) * r);
      s *= min(1.0, 2.0 * r / aa);
      mark += s * (k.z < u_dark ? -0.7 : 0.8);
    }
  }
  vec2 g = p * 4.0; ivec2 cell = ivec2(floor(g));
  vec3 h = hash3(cell, u_seed + 9.0), k = hash3(cell, u_seed + 10.0);
  if (h.z < u_hairs * 0.5) {
    vec2 d = fract(g) - 0.5; float a = h.x * 6.283;
    d = mat2(cos(a), -sin(a), sin(a), cos(a)) * d;
    float bend = (d.x * d.x - 0.03) * (k.x * 4.0 - 2.0) + sin(d.x * 14.0 + k.y * 6.0) * 0.02;
    float w = 0.0007 * 4.0;
    mark += smoothstep(w + aa * 4.0, w * 0.4, abs(d.y - bend)) * smoothstep(0.3, 0.24, abs(d.x)) * thin * (k.z < u_dark ? -0.6 : 0.6);
  }
  for (int i = 0; i < 6; i++) {
    vec3 s = hash3(ivec2(i, 21), u_seed);
    if (s.z > u_scratches) continue;
    float x = s.x * uRes.x / min(uRes.x, uRes.y) + (noise1(uv.y * 5.0 + float(i) * 9.0, u_seed) - 0.5) * 0.004;
    float on = smoothstep(0.35, 0.6, noise1(uv.y * (3.0 + s.y * 9.0) + float(i) * 31.0, u_seed + 2.0));
    mark += smoothstep(0.0007 + aa, 0.0002, abs(p.x - x)) * on * 0.45 * thin;
  }
  return toL(e + mark * (mark > 0.0 ? 1.0 - 0.5 * luma(e) : 1.0));
}`,
};

export const develop: EffectDef = {
  id: 'develop', name: 'Uneven development', group: 'Film',
  params: [
    amount('amount', 'Amount', 0.4),
    range('size', 'Blotch size', 0.5, 0.1, 1.5, 100),
    amount('edges', 'Edge fog', 0.4),
    color('color', 'Fog color', '#c8d8c0'),
    seed(9),
  ],
  shader: `
uniform float u_amount, u_size, u_edges, u_seed; uniform vec3 u_color;
vec3 effect(vec2 uv, vec3 c) {
  vec2 p = sq(uv) / u_size;
  float b = fbm(p * 1.8, u_seed) - 0.47, t = fbm(p * vec2(4.0, 0.7) + 9.0, u_seed + 4.0) - 0.47;
  vec3 e = toS(c);
  e += (b * vec3(0.55, 0.45, 0.25) + t * vec3(0.05, 0.1, 0.2)) * u_amount * 0.6;
  vec2 q = min(uv, 1.0 - uv) * uRes / min(uRes.x, uRes.y);
  float edge = 1.0 - smoothstep(0.0, 0.16, min(q.x, q.y) + (fbm(p * 5.0, u_seed + 2.0) - 0.47) * 0.16);
  return toL(mix(e, max(e, u_color), edge * u_edges * 0.6));
}`,
};
