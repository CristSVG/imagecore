import type { EffectDef, ParamDef } from '../engine/types';
import { parseCurve, sampleCurve, STRAIGHT } from './curve';
import { amount, signed } from './define';
import { findLut, lutPixels } from './lut';

export const curves: EffectDef = {
  id: 'curves', name: 'Curves', group: 'Color', colorOnly: true,
  params: [['all', 'All'], ['red', 'Red'], ['green', 'Green'], ['blue', 'Blue']].map(([key, label]): ParamDef =>
    ({ key, label, type: 'curve', def: STRAIGHT, section: label })),
  aux(_input, p, t) {
    const lines = ['red', 'green', 'blue', 'all'].map((key) => sampleCurve(parseCurve(String(p[key])), 1024));
    return [t.data(Float32Array.from({ length: 4096 }, (_, i) => lines[i % 4][i >> 2]), 1024, 1)];
  },
  shader: `
float at(float v) { return (clamp(v, 0.0, 1.0) * 1023.0 + 0.5) / 1024.0; }
vec3 effect(vec2 uv, vec3 c) {
  vec3 e = toS(c);
  e = vec3(texture(uAux0, vec2(at(e.r), 0.5)).a, texture(uAux0, vec2(at(e.g), 0.5)).a, texture(uAux0, vec2(at(e.b), 0.5)).a);
  return toL(vec3(texture(uAux0, vec2(at(e.r), 0.5)).r, texture(uAux0, vec2(at(e.g), 0.5)).g, texture(uAux0, vec2(at(e.b), 0.5)).b));
}`,
};

export const wheels: EffectDef = {
  id: 'wheels', name: 'Color wheels', group: 'Color', colorOnly: true,
  params: [['shadows', 'Shadows'], ['mids', 'Midtones'], ['lights', 'Highlights']].flatMap(([key, label]): ParamDef[] => [
    { key, label: `${label} color`, type: 'wheel', def: '0,0', section: label },
    { ...signed(`${key}Level`, `${label} brightness`), section: label },
  ]),
  shader: `
uniform vec3 u_shadows, u_mids, u_lights; uniform float u_shadowsLevel, u_midsLevel, u_lightsLevel;
vec3 effect(vec2 uv, vec3 c) {
  vec3 e = toS(c);
  float l = clamp(luma(e), 0.0, 1.0), s = (1.0 - l) * (1.0 - l), h = l * l, m = 1.0 - s - h;
  e += (u_shadows * 0.35 + u_shadowsLevel * 0.25) * s + (u_mids * 0.45 + u_midsLevel * 0.4) * m + (u_lights * 0.35 + u_lightsLevel * 0.25) * h;
  return toL(e);
}`,
};

const BANDS: Array<[string, string, number]> = [
  ['red', 'Reds', 0], ['orange', 'Oranges', 30], ['yellow', 'Yellows', 60], ['green', 'Greens', 120],
  ['aqua', 'Aquas', 180], ['blue', 'Blues', 225], ['purple', 'Purples', 270], ['magenta', 'Magentas', 315],
];

export const hsl: EffectDef = {
  id: 'hsl', name: 'Colors one by one', group: 'Color', colorOnly: true,
  params: BANDS.flatMap(([key, name]): ParamDef[] => [
    { ...signed(`${key}Hue`, 'Hue'), section: name },
    { ...signed(`${key}Sat`, 'Saturation'), section: name },
    { ...signed(`${key}Lum`, 'Brightness'), section: name },
  ]),
  shader: `
uniform float ${BANDS.map(([k]) => `u_${k}Hue, u_${k}Sat, u_${k}Lum`).join(', ')};
vec3 effect(vec2 uv, vec3 c) {
  vec3 e = clamp(toS(c), 0.0, 1.0);
  float hi = max(e.r, max(e.g, e.b)), lo = min(e.r, min(e.g, e.b)), d = hi - lo;
  if (d < 0.0005) return c;
  float h = hi == e.r ? mod((e.g - e.b) / d, 6.0) : hi == e.g ? (e.b - e.r) / d + 2.0 : (e.r - e.g) / d + 4.0;
  h *= 60.0;
  vec3 k = vec3(0.0);
${BANDS.map(([k, , at], i) => {
    const before = i ? BANDS[i - 1][2] : BANDS[7][2] - 360, after = i < 7 ? BANDS[i + 1][2] : 360;
    const wrap = i === 0 ? '(h > 180.0 ? h - 360.0 : h)' : 'h';
    return `  { float x = ${wrap} - ${at}.0; k += max(0.0, 1.0 - (x < 0.0 ? -x / ${at - before}.0 : x / ${after - at}.0)) * vec3(u_${k}Hue, u_${k}Sat, u_${k}Lum); }`;
  }).join('\n')}
  float grey = smoothstep(0.0, 0.12, d); // Near-greys have no real hue; leave them.
  h = mod(h + k.x * 40.0 * grey, 360.0) / 60.0;
  vec3 pure = clamp(abs(mod(h + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  vec3 o = lo + d * pure;
  float l = luma(o);
  o = mix(vec3(l), o, max(0.0, 1.0 + k.y * grey));
  return toL(o + k.z * grey * 0.35 * (1.0 - abs(2.0 * l - 1.0) * 0.6) * min(1.0, d * 2.5));
}`,
};

export const lut: EffectDef = {
  id: 'lut', name: 'LUT file', group: 'Color', colorOnly: true,
  params: [{ key: 'table', label: 'Color table', type: 'lut', def: '' }, amount('amount', 'Amount', 1)],
  aux(_input, p, t) {
    const { pixels, size } = lutPixels(findLut(String(p.table)));
    return [t.data(pixels, size * size, size)];
  },
  shader: `
uniform float u_amount;
vec3 effect(vec2 uv, vec3 c) {
  float n = float(textureSize(uAux0, 0).y);
  vec3 e = clamp(toS(c), 0.0, 1.0), p = e * (n - 1.0);
  float b = min(floor(p.b), n - 2.0);
  vec2 at = vec2((p.r + 0.5) / (n * n), (p.g + 0.5) / n);
  vec3 o = mix(texture(uAux0, at + vec2(b / n, 0.0)).rgb, texture(uAux0, at + vec2((b + 1.0) / n, 0.0)).rgb, p.b - b);
  return toL(mix(e, o, u_amount));
}`,
};

/** Writes a table as a .cube file. */
export const cubeText = (title: string, size: number, data: Float32Array) => {
  const rows = Array.from({ length: size ** 3 }, (_, i) => [0, 1, 2].map((c) => Math.min(1, Math.max(0, data[i * 3 + c])).toFixed(6)).join(' '));
  return `TITLE "${title.replaceAll('"', "'")}"\nLUT_3D_SIZE ${size}\n${rows.join('\n')}\n`;
};
