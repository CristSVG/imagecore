import type { EffectDef } from '../engine/types';
import { amount, color, range, seed } from './define';

const POINTS = `uniform float uThreshold;
vec4 frag(vec2 uv) {
  vec2 t = 2.5 / vec2(textureSize(uTex, 0));
  vec3 c = texture(uTex, uv).rgb, around = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7853982;
    around += texture(uTex, uv + vec2(cos(a), sin(a)) * t * 3.0).rgb / 8.0;
  }
  // Small bright points sparkle; large bright areas do not.
  float l = toS(vec3(luma(c))).r, d = l - toS(vec3(luma(around))).r;
  return vec4(c * smoothstep(uThreshold, uThreshold + 0.12, l) * smoothstep(0.08, 0.3, d), 1.0);
}`;
const STAR = `uniform float uLength, uRays, uAngle, uAspect;
vec4 frag(vec2 uv) {
  vec3 s = texture(uTex, uv).rgb * 2.0;
  for (int r = 0; r < 8; r++) {
    if (float(r) >= uRays) break;
    float a = uAngle + float(r) * 6.2831853 / uRays;
    vec2 d = vec2(cos(a) / uAspect, sin(a)) * uLength / 28.0;
    for (int i = 1; i <= 28; i++) {
      float f = 1.0 - float(i) / 29.0;
      s += texture(uTex, uv + d * float(i)).rgb * f * f * 0.55;
    }
  }
  return vec4(s, 1.0);
}`;

export const sparkle: EffectDef = {
  id: 'sparkle', name: 'Sparkle', group: 'Shine',
  params: [
    amount('amount', 'Amount', 0.5),
    amount('threshold', 'Starts at', 0.65),
    range('length', 'Length', 0.05, 0.01, 0.2, 500),
    range('rays', 'Rays', 4, 2, 8),
    range('angle', 'Angle', 0, 0, 90),
    color('tint', 'Tint', '#ffffff'),
  ],
  aux(input, p, t) {
    const k = Math.min(1, 900 / Math.max(t.w, t.h));
    const small = t.shrink(input, t.w * k, t.h * k);
    const points = t.pass(POINTS, { uTex: small, uThreshold: Number(p.threshold) }, small.w, small.h);
    const star = t.pass(STAR, {
      uTex: points, uLength: (Number(p.length) * Math.min(t.w, t.h)) / t.h, uRays: Math.round(Number(p.rays)),
      uAngle: (Number(p.angle) * Math.PI) / 180, uAspect: t.w / t.h,
    }, small.w, small.h);
    t.release(small, points);
    return [star];
  },
  shader: `
uniform float u_amount; uniform vec3 u_tint;
vec3 effect(vec2 uv, vec3 c) { return screenAdd(c, texture(uAux0, uv).rgb * toL(u_tint) * u_amount * 1.6); }`,
};

export const iridescence: EffectDef = {
  id: 'iridescence', name: 'Iridescence', group: 'Shine',
  params: [
    amount('amount', 'Amount', 0.4),
    range('bands', 'Bands', 1.6, 0.3, 6, 10),
    amount('flow', 'Flow', 0.5),
    amount('hue', 'Hue', 0),
    amount('pastel', 'Pastel', 0.6),
    seed(5),
  ],
  shader: `
uniform float u_amount, u_bands, u_flow, u_hue, u_pastel, u_seed;
vec3 effect(vec2 uv, vec3 c) {
  vec3 e = toS(c);
  float l = clamp(luma(e), 0.0, 1.0);
  vec2 p = sq(uv);
  float t = l * u_bands + (fbm(p * 1.4, u_seed) * 2.0 + p.x * 0.5 - p.y * 0.35) * u_flow + u_hue;
  vec3 film = 0.5 + 0.5 * cos(6.2831853 * (t + vec3(0.0, 0.33, 0.67)));
  film = mix(film, vec3(1.0), u_pastel * 0.45);
  film += l - luma(film);
  vec3 soft = 1.0 - (1.0 - min(e, 1.0)) * (1.0 - clamp(film, 0.0, 1.0) * 0.35);
  return toL(mix(e, mix(film, soft, 0.45), u_amount * (0.25 + 0.75 * smoothstep(0.1, 0.8, l))));
}`,
};

export const flare: EffectDef = {
  id: 'flare', name: 'Lens flare', group: 'Shine',
  params: [
    amount('amount', 'Amount', 0.5),
    amount('x', 'Across', 0.8),
    amount('y', 'Down', 0.12),
    range('size', 'Size', 0.5, 0.1, 1.5, 100),
    amount('ghosts', 'Lens spots', 0.5),
    color('tint', 'Color', '#fff3d6'),
  ],
  shader: `
uniform float u_amount, u_x, u_y, u_size, u_ghosts; uniform vec3 u_tint;
vec3 effect(vec2 uv, vec3 c) {
  vec2 sun = sq(vec2(u_x, u_y)), mid = sq(vec2(0.5)), p = sq(uv), d = p - sun;
  float r = length(d) / u_size, a = atan(d.y, d.x);
  float rays = 0.75 + 0.25 * sin(a * 7.0 + 0.6) * sin(a * 11.0 + 2.0);
  vec3 g = toL(u_tint) * (exp(-r * 9.0) * 3.0 + exp(-r * 2.6) * 0.5 * rays);
  float ring = abs(r - 0.62);
  g += 0.10 * exp(-pow(ring * 14.0, 2.0)) * (0.5 + 0.5 * cos(6.283 * (r * 3.0 + vec3(0.0, 0.33, 0.67))));
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    vec2 at = mix(sun, mid, 0.5 + k * 0.33);
    float s = u_size * (0.05 + 0.055 * fract(k * 0.618 + 0.2)), q = length(p - at) / s;
    float disk = smoothstep(1.0, 0.86, q) * (0.35 + 0.65 * q * q);
    g += u_ghosts * 0.16 * disk * (0.55 + 0.45 * cos(6.283 * (k * 0.21 + vec3(0.1, 0.45, 0.75))));
  }
  return screenAdd(c, g * u_amount * 1.4);
}`,
};

export const bubbles: EffectDef = {
  id: 'bubbles', name: 'Bubbles', group: 'Shine',
  params: [
    amount('amount', 'Amount', 0.6),
    range('count', 'How many', 16, 1, 40),
    range('size', 'Size', 0.09, 0.02, 0.25, 400),
    amount('middle', 'Keep middle clear', 0.7),
    seed(12),
  ],
  shader: `
uniform float u_amount, u_count, u_size, u_middle, u_seed;
vec3 effect(vec2 uv, vec3 c) {
  vec2 p = sq(uv), full = sq(vec2(1.0));
  vec3 o = c;
  for (int i = 0; i < 40; i++) {
    if (float(i) >= u_count) break;
    vec3 h = hash3(ivec2(i, 3), u_seed), k = hash3(ivec2(i, 8), u_seed);
    vec2 at = h.xy * 2.0 - 1.0;
    float far = length(at);
    if (far < u_middle * 0.8) at *= u_middle * 0.8 / max(far, 0.05) * (1.0 + h.z * 0.3);
    at = (at * 0.5 + 0.5) * full;
    float r = u_size * (0.25 + 1.1 * h.z * h.z);
    vec2 d = (p - at) / r;
    float q = length(d);
    if (q > 1.05) continue;
    float edge = smoothstep(1.0 + 1.5 * px() / r, 1.0 - 1.5 * px() / r, q);
    float rim = pow(q, 7.0);
    vec3 film = 0.6 + 0.4 * cos(6.283 * (d.y * 0.45 + d.x * 0.2 + k.x + vec3(0.0, 0.33, 0.67)));
    vec3 g = film * rim * 0.75 + 0.05 * vec3(0.7, 0.95, 1.0);
    g += exp(-pow(length((d - vec2(-0.42, -0.48)) * vec2(1.0, 1.7)) * 4.5, 2.0)) * 1.3;
    g += exp(-pow(length((d - vec2(0.42, 0.5)) * vec2(1.0, 1.5)) * 5.0, 2.0)) * 0.35;
    o = mix(o, screenAdd(o * (1.0 - rim * 0.15), g), edge * u_amount);
  }
  return o;
}`,
};

export const gloss: EffectDef = {
  id: 'gloss', name: 'Gloss', group: 'Shine',
  params: [amount('amount', 'Amount', 0.3), amount('height', 'Height', 0.4), amount('curve', 'Curve', 0.5)],
  shader: `
uniform float u_amount, u_height, u_curve;
vec3 effect(vec2 uv, vec3 c) {
  float x = uv.x * 2.0 - 1.0;
  float line = u_height + (x * x - 0.5) * u_curve * 0.35;
  float m = smoothstep(px() * 1.5, -px() * 1.5, uv.y - line) * mix(0.9, 0.18, clamp(uv.y / max(line, 0.01), 0.0, 1.0));
  vec3 e = toS(c);
  return toL(1.0 - (1.0 - min(e, 1.0)) * (1.0 - m * u_amount * 0.75));
}`,
};
