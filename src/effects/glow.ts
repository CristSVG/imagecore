import type { AuxTools, EffectDef, Tex } from '../engine/types';
import { amount, color, range } from './define';

const EXTRACT = `uniform float uThreshold, uSoft;
vec4 frag(vec2 uv) {
  vec3 c = texture(uTex, uv).rgb;
  float l = toS(vec3(max(c.r, max(c.g, c.b)))).r;
  float w = smoothstep(uThreshold - uSoft, uThreshold + uSoft, l);
  return vec4(c * w * (1.0 + w), 1.0);
}`;

function highlights(input: Tex, threshold: number, tools: AuxTools) {
  const small = tools.shrink(input, tools.w / 2, tools.h / 2);
  const out = tools.pass(EXTRACT, { uTex: small, uThreshold: threshold, uSoft: 0.15 }, small.w, small.h);
  tools.release(small);
  return out;
}

export const bloom: EffectDef = {
  id: 'bloom', name: 'Bloom', group: 'Glow',
  params: [
    amount('amount', 'Amount', 0.4),
    amount('threshold', 'Starts at', 0.6),
    range('radius', 'Spread', 0.05, 0.005, 0.2, 500),
    color('tint', 'Tint', '#ffffff'),
  ],
  aux(input, p, t) {
    const bright = highlights(input, Number(p.threshold), t);
    const near = t.blur(bright, Number(p.radius) * 0.3);
    const far = t.blur(near, Number(p.radius) * 1.4);
    t.release(bright);
    return [near, far];
  },
  shader: `
uniform float u_amount; uniform vec3 u_tint;
vec3 effect(vec2 uv, vec3 c) {
  vec3 b = texture(uAux0, uv).rgb * 0.45 + texture(uAux1, uv).rgb * 0.75;
  return screenAdd(c, b * toL(u_tint) * u_amount * 1.8);
}`,
};

export const softFocus: EffectDef = {
  id: 'softFocus', name: 'Soft focus', group: 'Glow',
  params: [
    amount('amount', 'Dreaminess', 0.4),
    amount('softness', 'Softness', 0.2),
    range('radius', 'Spread', 0.015, 0.002, 0.06, 1000),
  ],
  aux: (input, p, t) => [t.blur(input, Number(p.radius))],
  shader: `
uniform float u_amount, u_softness;
vec3 effect(vec2 uv, vec3 c) {
  vec3 e = toS(c), b = toS(texture(uAux0, uv).rgb);
  vec3 m = mix(e, b, u_softness);
  vec3 s = 1.0 - (1.0 - min(m, 1.0)) * (1.0 - min(b, 1.0) * 0.75);
  return toL(mix(m, s, u_amount * 0.8));
}`,
};

export const halation: EffectDef = {
  id: 'halation', name: 'Halation', group: 'Glow',
  params: [
    amount('amount', 'Amount', 0.4),
    amount('threshold', 'Starts at', 0.75),
    range('radius', 'Spread', 0.012, 0.002, 0.05, 1000),
    color('tint', 'Color', '#ff5a24'),
  ],
  aux(input, p, t) {
    const bright = highlights(input, Number(p.threshold), t);
    const glow = t.blur(bright, Number(p.radius));
    t.release(bright);
    return [glow];
  },
  shader: `
uniform float u_amount; uniform vec3 u_tint;
vec3 effect(vec2 uv, vec3 c) {
  float b = luma(texture(uAux0, uv).rgb);
  return screenAdd(c, toL(u_tint) * b * u_amount * 2.0 * (1.0 - 0.6 * smoothstep(0.3, 1.0, luma(c))));
}`,
};

const COLUMN = `
vec4 frag(vec2 uv) {
  float s = 0.0;
  for (int i = 0; i < 64; i++) {
    float y = (float(i) + 0.5) / 64.0;
    s += luma(texture(uTex, vec2(uv.x, y)).rgb) * exp(-abs(y - uv.y) * 1.2);
  }
  return vec4(vec3(s / 64.0), 1.0);
}`;
/** Removes the part shared with neighbouring columns, so a bright sky does not veil the picture. */
const NARROW = `
vec4 frag(vec2 uv) {
  float s = texture(uTex, uv).r, m = 0.0;
  for (int i = -16; i <= 16; i++) m += texture(uTex, uv + vec2(float(i) * 0.005, 0.0)).r;
  return vec4(vec3(max(s - m / 33.0 * 0.92, 0.0)), 1.0);
}`;

export const smear: EffectDef = {
  id: 'smear', name: 'Sensor smear', group: 'Digital',
  params: [
    amount('amount', 'Amount', 0.3),
    amount('threshold', 'Starts at', 0.9),
    color('tint', 'Color', '#d9b8ff'),
  ],
  aux(input, p, t) {
    const bright = highlights(input, Number(p.threshold), t);
    const w = Math.min(640, bright.w);
    const rows = t.shrink(bright, w, 64);
    const column = t.pass(COLUMN, { uTex: rows }, w, 64);
    const out = t.pass(NARROW, { uTex: column }, w, 64);
    t.release(bright, rows, column);
    return [out];
  },
  shader: `
uniform float u_amount; uniform vec3 u_tint;
vec3 effect(vec2 uv, vec3 c) {
  return screenAdd(c, toL(u_tint) * texture(uAux0, uv).r * u_amount * 4.0);
}`,
};
