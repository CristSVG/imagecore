import type { EffectDef } from '../engine/types';
import { amount, choice, range, seed } from './define';

const YIQ = `
vec3 toYiq(vec3 c) { return vec3(dot(c, vec3(0.299, 0.587, 0.114)), dot(c, vec3(0.596, -0.274, -0.322)), dot(c, vec3(0.211, -0.523, 0.312))); }
vec3 fromYiq(vec3 y) { return vec3(y.x + 0.956 * y.y + 0.621 * y.z, y.x - 0.272 * y.y - 0.647 * y.z, y.x - 1.106 * y.y + 1.703 * y.z); }`;

/** Tape stores brightness sharply and color blurrily, so each gets its own filter along the line. */
const SIGNAL = `${YIQ}
uniform float uLuma, uChroma, uShift, uRing;
vec4 frag(vec2 uv) {
  float t = 1.0 / uRes.x;
  float y = 0.0, yw = 0.0, wide = 0.0, ww = 0.0, cw = 0.0; vec2 iq = vec2(0.0);
  for (int i = -24; i <= 24; i++) {
    float x = float(i);
    vec3 s = toYiq(toS(texture(uTex, uv + vec2(x * t, 0.0)).rgb));
    float a = exp(-0.5 * x * x / (uLuma * uLuma)); y += s.x * a; yw += a;
    float b = exp(-0.5 * x * x / (uLuma * uLuma * 6.0)); wide += s.x * b; ww += b;
    float k = exp(-0.5 * pow((x + uShift) / uChroma, 2.0)); iq += s.yz * k; cw += k;
  }
  y /= yw;
  y += (y - wide / ww) * uRing;
  return vec4(toL(clamp(fromYiq(vec3(y, iq / cw)), 0.0, 1.0)), 1.0);
}`;

export const signal: EffectDef = {
  id: 'signal', name: 'Tape signal', group: 'Tape',
  params: [
    range('lines', 'Lines', 480, 160, 720),
    amount('softness', 'Blur', 0.35),
    amount('bleed', 'Color bleed', 0.5),
    amount('shift', 'Color offset', 0.3),
    amount('ringing', 'Edge ringing', 0.4),
  ],
  aux(input, p, t) {
    const short = Math.min(t.w, t.h);
    const rows = Math.min(t.h, (Number(p.lines) * t.h) / short);
    const cols = Math.min(t.w, (rows * t.w) / t.h);
    // Filter widths are set for 480 lines; keep them the same size on the picture at any count.
    const k = (rows * short) / t.h / 480;
    const lines = t.shrink(input, cols, rows);
    const out = t.pass(SIGNAL, {
      uTex: lines,
      uLuma: Math.max(0.35, (0.4 + Number(p.softness) * 2.6) * k),
      uChroma: Math.max(0.4, (0.6 + Number(p.bleed) * 8) * k),
      uShift: Number(p.shift) * -9 * k,
      uRing: Number(p.ringing) * 1.8,
    }, lines.w, lines.h);
    t.release(lines);
    return [out];
  },
  shader: `vec3 effect(vec2 uv, vec3 c) { return texture(uAux0, uv).rgb; }`,
};

export const scanlines: EffectDef = {
  id: 'scanlines', name: 'Scanlines', group: 'Tape',
  params: [
    amount('amount', 'Amount', 0.3),
    range('lines', 'Lines', 240, 80, 480),
    range('comb', 'Interlace tear', 0.001, 0, 0.01, 10000),
  ],
  reach: (p) => Number(p.comb),
  shader: `
uniform float u_amount, u_lines, u_comb;
vec3 effect(vec2 uv, vec3 c) {
  float y = sq(uv).y * u_lines;
  float odd = mod(floor(y * 2.0), 2.0) * 2.0 - 1.0;
  vec3 e = toS(src(vec2(clamp(uv.x + odd * u_comb * 0.5, 0.0, 1.0), uv.y)));
  float seen = smoothstep(0.7, 0.3, px() * u_lines);
  float s = 0.5 - 0.5 * seen * cos(y * 6.28318);
  return toL(e * (1.0 - u_amount * s * 0.7) * (1.0 + u_amount * 0.2));
}`,
};

export const tracking: EffectDef = {
  id: 'tracking', name: 'Tracking', group: 'Tape',
  params: [
    amount('wobble', 'Wobble', 0.3),
    amount('band', 'Noise band', 0.4),
    amount('position', 'Band position', 0.8),
    amount('bottom', 'Bottom tear', 0.5),
    amount('dropouts', 'Dropouts', 0.3),
    seed(4),
  ],
  reach: (p) => 0.006 * Number(p.wobble) + 0.05 * Number(p.band) + 0.09 * Number(p.bottom) + 0.002,
  shader: `
uniform float u_wobble, u_band, u_position, u_bottom, u_dropouts, u_seed;
vec3 effect(vec2 uv, vec3 c) {
  float rows = 480.0;
  float line = floor(sq(uv).y * rows);
  float x = uv.x;
  x += (noise1(line * 0.03, u_seed) - 0.5) * 0.007 * u_wobble;
  x += (hash1(line, u_seed + 1.0) - 0.5) * 0.0025 * u_wobble;

  float b = 1.0 - smoothstep(0.0, 0.035, abs(uv.y - u_position + (noise1(uv.x * 3.0, u_seed) - 0.5) * 0.012));
  x += b * (noise1(line * 0.3, u_seed + 2.0) - 0.35) * 0.05 * u_band;

  float tear = smoothstep(0.972, 1.0, uv.y) * u_bottom;
  x += tear * (0.05 + 0.035 * hash1(line, u_seed + 3.0));
  vec3 e = toS(src(vec2(clamp(x, 0.0, 1.0), uv.y)));

  float cell = floor(sq(uv).x * 170.0);
  float speck = hash3(ivec2(int(cell), int(line)), u_seed + 4.0).x;
  e = mix(e, vec3(luma(e)), b * u_band * 0.6);
  e += b * u_band * smoothstep(0.72, 1.0, speck) * 0.75;
  e += tear * (speck - 0.4) * 0.6;

  vec3 d = hash3(ivec2(int(line), 77), u_seed + 5.0);
  float run = (uv.x - d.y) / (0.02 + d.z * 0.12);
  if (d.x < u_dropouts * 0.035 && run > 0.0 && run < 1.0) e += (1.0 - run) * 0.7 * (0.5 + speck * 0.5);
  return toL(e);
}`,
};

export const ghost: EffectDef = {
  id: 'ghost', name: 'Ghosting', group: 'Tape',
  params: [
    amount('amount', 'Amount', 0.2),
    range('distance', 'Distance', 0.012, 0, 0.05, 1000),
    choice('direction', 'Direction', ['Right', 'Left']),
  ],
  reach: (p) => Number(p.distance),
  shader: `
uniform float u_amount, u_distance, u_direction;
vec3 effect(vec2 uv, vec3 c) {
  float x = uv.x + (u_direction < 0.5 ? -1.0 : 1.0) * u_distance;
  vec3 e = toS(c);
  float g = luma(toS(src(vec2(clamp(x, 0.0, 1.0), uv.y))));
  return toL(e + (g - luma(e)) * u_amount * 0.5);
}`,
};
