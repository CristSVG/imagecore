import type { EffectDef } from '../engine/types';
import { amount, choice, color, range, seed, signed } from './define';

export const clarity: EffectDef = {
  id: 'clarity', name: 'Clarity', group: 'Light',
  params: [signed('amount', 'Amount', 0.3), range('radius', 'Scale', 0.03, 0.005, 0.1, 1000)],
  aux: (input, p, t) => [t.blur(input, Number(p.radius))],
  shader: `
uniform float u_amount;
vec3 effect(vec2 uv, vec3 c) {
  vec3 e = toS(c);
  float l = luma(e), b = luma(toS(texture(uAux0, uv).rgb));
  float mid = 1.0 - pow(abs(clamp(l, 0.0, 1.0) * 2.0 - 1.0), 2.0) * 0.7;
  return toL(e + (l - b) * u_amount * mid * 0.9);
}`,
};

export const haze: EffectDef = {
  id: 'haze', name: 'Haze', group: 'Light',
  params: [
    amount('amount', 'Amount', 0.5),
    choice('from', 'Gathers', ['At the top', 'At the bottom', 'Everywhere']),
    amount('reach', 'Reach', 0.6),
    amount('drift', 'Drift', 0.5),
    color('color', 'Color', '#dfe4ea'),
    seed(2),
  ],
  shader: `
uniform float u_amount, u_from, u_reach, u_drift, u_seed; uniform vec3 u_color;
vec3 effect(vec2 uv, vec3 c) {
  float y = u_from < 0.5 ? uv.y : 1.0 - uv.y;
  float f = fbm(sq(uv) * vec2(1.6, 3.2), u_seed) - 0.47;
  float m = u_from > 1.5 ? u_reach : 1.0 - smoothstep(u_reach * 0.1, u_reach * 1.25 + 0.05, y + f * u_drift * 0.9);
  // Fog hides dark things first, the way distance does.
  float l = clamp(luma(toS(c)), 0.0, 1.0);
  m *= mix(1.0, 0.65, l) * (1.0 + f * u_drift);
  return mix(c, toL(u_color), clamp(m * u_amount, 0.0, 0.97));
}`,
};

export const echo: EffectDef = {
  id: 'echo', name: 'Double image', group: 'Glow',
  params: [
    amount('amount', 'Amount', 0.4),
    range('x', 'Shift across', 0.05, -0.3, 0.3, 100),
    range('y', 'Shift down', 0, -0.3, 0.3, 100),
    range('scale', 'Scale', 1.05, 0.8, 1.6, 100),
    amount('split', 'Color split', 0),
    range('blur', 'Blur', 0.004, 0.0005, 0.03, 2000),
  ],
  aux: (input, p, t) => [t.blur(input, Number(p.blur))],
  shader: `
uniform float u_amount, u_x, u_y, u_scale, u_split;
vec3 at(vec2 uv, float k) {
  vec2 p = (uv - 0.5) / mix(1.0, u_scale, k) + 0.5 - vec2(u_x, u_y) * k;
  vec2 e = smoothstep(vec2(0.0), vec2(0.06), p) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - p);
  return texture(uAux0, p).rgb * e.x * e.y;
}
vec3 effect(vec2 uv, vec3 c) {
  vec3 g = at(uv, 1.0);
  if (u_split > 0.0) g = mix(g, vec3(at(uv, 1.0 - u_split * 0.5).r, g.g, at(uv, 1.0 + u_split * 0.5).b), 1.0);
  vec3 a = toS(c), b = toS(g);
  vec3 s = 1.0 - (1.0 - min(a, 1.0) * (1.0 - u_amount * 0.35)) * (1.0 - min(b, 1.0) * u_amount * 0.7);
  return toL(s);
}`,
};
