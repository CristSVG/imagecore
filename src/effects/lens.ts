import type { EffectDef } from '../engine/types';
import { amount, color, range, signed } from './define';

const CORNER = `float corner(vec2 uv) { vec2 d = (uv - 0.5) * 2.0; return length(d) / 1.41421; }`;

export const vignette: EffectDef = {
  id: 'vignette', name: 'Vignette', group: 'Lens',
  params: [
    amount('amount', 'Amount', 0.4),
    amount('size', 'Clear area', 0.4),
    amount('softness', 'Softness', 0.7, 0.05, 1),
    color('color', 'Color', '#000000'),
  ],
  shader: `${CORNER}
uniform float u_amount, u_size, u_softness; uniform vec3 u_color;
vec3 effect(vec2 uv, vec3 c) {
  float m = smoothstep(u_size, u_size + u_softness, corner(uv)) * u_amount;
  return mix(c, toL(u_color), m);
}`,
};

export const aberration: EffectDef = {
  id: 'aberration', name: 'Color fringing', group: 'Lens',
  params: [range('amount', 'Amount', 0.003, 0, 0.012, 8000)],
  reach: (p) => Number(p.amount) * 0.75,
  shader: `${CORNER}
uniform float u_amount;
vec3 effect(vec2 uv, vec3 c) {
  vec2 d = (uv - 0.5) * u_amount * (0.3 + corner(uv));
  vec3 s = vec3(0.0), w = vec3(0.0);
  for (int i = 0; i < 9; i++) {
    float t = float(i) / 4.0 - 1.0;
    vec3 k = vec3(max(t, 0.0), 1.0 - abs(t), max(-t, 0.0)) + 0.02;
    s += src(clamp(uv + d * t, 0.0, 1.0)) * k; w += k;
  }
  return s / w;
}`,
};

export const edgeBlur: EffectDef = {
  id: 'edgeBlur', name: 'Soft corners', group: 'Lens',
  params: [
    amount('amount', 'Amount', 0.6),
    amount('size', 'Sharp area', 0.35),
    range('radius', 'Blur', 0.006, 0.001, 0.03, 2000),
  ],
  aux: (input, p, t) => [t.blur(input, Number(p.radius))],
  shader: `${CORNER}
uniform float u_amount, u_size;
vec3 effect(vec2 uv, vec3 c) {
  return mix(c, texture(uAux0, uv).rgb, u_amount * smoothstep(u_size, 1.0, corner(uv)));
}`,
};

export const flash: EffectDef = {
  id: 'flash', name: 'Flash', group: 'Light',
  params: [
    amount('amount', 'Amount', 0.6),
    amount('strength', 'Power', 0.5),
    range('radius', 'Reach', 0.6, 0.2, 1.5, 100),
    amount('ambient', 'Room light', 0.35),
    amount('x', 'Across', 0.5),
    amount('y', 'Down', 0.45),
    signed('warmth', 'Warmth', -0.1),
  ],
  shader: `
uniform float u_amount, u_strength, u_radius, u_ambient, u_x, u_y, u_warmth;
vec3 effect(vec2 uv, vec3 c) {
  float d = distance(sq(uv), sq(vec2(u_x, u_y))) / u_radius;
  float g = 1.0 / pow(1.0 + d * d, 1.6);
  vec3 lamp = exp2(vec3(0.4, 0.0, -0.5) * u_warmth);
  vec3 lit = c * (u_ambient + g * (0.8 + u_strength * 1.8) * lamp);
  return mix(c, lit, u_amount);
}`,
};
