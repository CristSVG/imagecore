import type { EffectDef } from '../engine/types';
import { amount, choice, color, range, seed } from './define';

export const rays: EffectDef = {
  id: 'rays', name: 'Light rays', group: 'Light',
  params: [
    amount('amount', 'Amount', 0.4),
    range('x', 'Across', 0.1, -0.5, 1.5, 100),
    range('y', 'Down', -0.2, -0.5, 1.5, 100),
    range('length', 'Length', 0.9, 0.2, 2.5, 100),
    range('count', 'How many', 7, 2, 20),
    amount('softness', 'Softness', 0.5),
    color('color', 'Color', '#ffe2b0'),
    seed(3),
  ],
  shader: `
uniform float u_amount, u_length, u_count, u_softness, u_seed, u_x, u_y; uniform vec3 u_color;
vec3 effect(vec2 uv, vec3 c) {
  vec2 d = sq(uv) - sq(vec2(u_x, u_y));
  float r = length(d);
  vec2 way = d / max(r, 0.0001);
  // Noise read around a circle, so the rays have no start or end.
  float n = noise3(way * u_count, u_seed).x * 0.6 + noise3(way * u_count * 2.7, u_seed + 1.0).x * 0.4;
  float wide = mix(0.06, 0.4, u_softness);
  float beam = smoothstep(0.52 - wide, 0.52 + wide, n) * smoothstep(0.0, 0.15, r) + 0.12;
  float air = 0.75 + 0.5 * fbm(sq(uv) * 2.5, u_seed + 9.0);
  return screenAdd(c, toL(u_color) * beam * air * exp(-r / u_length * 1.3) * u_amount * 1.5);
}`,
};

export const caustics: EffectDef = {
  id: 'caustics', name: 'Water light', group: 'Shine',
  params: [
    amount('amount', 'Amount', 0.4),
    range('size', 'Ripple size', 0.25, 0.05, 0.8, 100),
    amount('sharpness', 'Sharpness', 0.5),
    amount('fade', 'Fade with depth', 0.4),
    color('color', 'Color', '#c8fff4'),
    seed(4),
  ],
  shader: `
uniform float u_amount, u_size, u_sharpness, u_fade, u_seed; uniform vec3 u_color;
float web(vec2 p, float s) {
  p += (noise3(p * 0.9, s).xy - 0.5) * 1.5;
  float near = 9.0, next = 9.0;
  ivec2 cell = ivec2(floor(p));
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec2 at = cell + ivec2(x, y);
    float d = length(vec2(at) + hash3(at, s + 3.0).xy - p);
    if (d < near) { next = near; near = d; } else next = min(next, d);
  }
  return exp(-(next - near) * mix(4.0, 16.0, u_sharpness));
}
vec3 effect(vec2 uv, vec3 c) {
  vec2 p = sq(uv) / u_size;
  float v = web(p, u_seed) * 0.75 + web(p * 1.6 + 5.0, u_seed + 20.0) * 0.4;
  v *= 0.45 + 0.9 * noise3(p * 0.35, u_seed + 40.0).x;
  v *= mix(1.0, smoothstep(1.05, 0.0, uv.y), u_fade);
  // Falls on the scene, so bright things catch more of it.
  return screenAdd(c, toL(u_color) * v * u_amount * (0.12 + 1.7 * c));
}`,
};

export const bokeh: EffectDef = {
  id: 'bokeh', name: 'Floating lights', group: 'Shine',
  params: [
    amount('amount', 'Amount', 0.5),
    choice('shape', 'Shape', ['Round', 'Heart', 'Star']),
    range('count', 'How many', 18, 1, 40),
    range('size', 'Size', 0.06, 0.004, 0.2, 500),
    amount('blur', 'Softness', 0.3),
    amount('middle', 'Keep middle clear', 0.6),
    color('color', 'Color', '#ffe0a8'),
    amount('variety', 'Color variety', 0.2),
    seed(6),
  ],
  shader: `
uniform float u_amount, u_shape, u_count, u_size, u_blur, u_middle, u_variety, u_seed; uniform vec3 u_color;
/** Distance to the edge, negative inside, for a shape about 1 in radius. */
float outline(vec2 p) {
  if (u_shape > 1.5) {
    float a = mod(atan(p.x, -p.y), 1.2566371) - 0.6283185, r = length(p);
    vec2 q = r * vec2(cos(a), abs(sin(a))), tip = vec2(1.0, 0.0), dip = 0.5 * vec2(0.809017, 0.587785);
    vec2 e = tip - dip;
    return (e.x * (q.y - dip.y) - e.y * (q.x - dip.x)) / length(e);
  }
  if (u_shape > 0.5) {
    p = vec2(abs(p.x), 0.62 - p.y * 0.62) * vec2(0.62, 1.0);
    if (p.y + p.x > 1.0) return (length(p - vec2(0.25, 0.75)) - 0.3535534) * 1.6;
    float m = 0.5 * max(p.x + p.y, 0.0);
    return sqrt(min(dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)), dot(p - m, p - m))) * sign(p.x - p.y) * 1.6;
  }
  return length(p) - 1.0;
}
vec3 effect(vec2 uv, vec3 c) {
  vec2 p = sq(uv), full = sq(vec2(1.0));
  vec3 g = vec3(0.0);
  for (int i = 0; i < 40; i++) {
    if (float(i) >= u_count) break;
    vec3 h = hash3(ivec2(i, 5), u_seed), k = hash3(ivec2(i, 11), u_seed);
    vec2 at = h.xy * 2.0 - 1.0;
    float far = length(at);
    if (far < u_middle * 0.8) at *= u_middle * 0.8 / max(far, 0.05) * (1.0 + h.z * 0.3);
    float r = u_size * (0.4 + 0.9 * h.z), turn = (k.y - 0.5) * 0.9;
    vec2 d = (p - (at * 0.5 + 0.5) * full) / r;
    if (dot(d, d) > 4.0) continue;
    d = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * d;
    float soft = 1.5 * px() / r + u_blur * 0.55, e = outline(d);
    // Out-of-focus points are a little brighter at the rim.
    float disc = smoothstep(soft, -soft, e) * (0.65 + 0.35 * smoothstep(-0.45, 0.0, e));
    vec3 tint = mix(u_color, 0.65 + 0.35 * cos(6.2831853 * (k.x + vec3(0.0, 0.33, 0.67))), u_variety);
    g += toL(tint) * disc * (0.25 + 0.75 * k.z);
  }
  return screenAdd(c, g * u_amount);
}`,
};
