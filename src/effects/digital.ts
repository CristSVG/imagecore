import type { EffectDef } from '../engine/types';
import { amount, range, seed } from './define';

export const sensorNoise: EffectDef = {
  id: 'sensorNoise', name: 'Sensor noise', group: 'Digital',
  params: [
    amount('luma', 'Brightness noise', 0.3),
    amount('chroma', 'Color noise', 0.4),
    range('size', 'Size', 0.0012, 0.0006, 0.006, 1000, 1),
    amount('shadows', 'Mostly in shadows', 0.7),
    seed(6),
  ],
  shader: `
uniform float u_luma, u_chroma, u_size, u_shadows, u_seed;
vec3 effect(vec2 uv, vec3 c) {
  vec2 p = sq(uv) / u_size;
  float seen = min(1.0, u_size / px());
  vec3 fine = hash3(ivec2(floor(p)), u_seed) + hash3(ivec2(floor(p)), u_seed + 1.0) - 1.0;
  vec3 blot = noise3(p / 4.0, u_seed + 2.0) - 0.5;
  blot -= luma(blot);
  vec3 e = toS(c);
  float r = mix(1.0, pow(1.0 - clamp(luma(e), 0.0, 1.0), 1.7), u_shadows);
  e += fine.g * u_luma * 0.28 * r * seen;
  e += (blot * 0.7 + (fine - fine.g) * 0.12 * seen) * u_chroma * 0.45 * r;
  return toL(e);
}`,
};

export const sharpen: EffectDef = {
  id: 'sharpen', name: 'Oversharpen', group: 'Digital',
  params: [
    amount('amount', 'Amount', 0.5),
    range('radius', 'Width', 0.0015, 0.0005, 0.005, 1000, 1),
  ],
  reach: (p) => Number(p.radius),
  shader: `
uniform float u_amount, u_radius;
vec3 effect(vec2 uv, vec3 c) {
  vec2 k = u_radius * min(uRes.x, uRes.y) / uRes;
  vec3 b = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7853982;
    b += toS(src(clamp(uv + vec2(cos(a), sin(a)) * k, 0.0, 1.0)));
  }
  vec3 e = toS(c);
  float d = luma(e - b / 8.0);
  return toL(clamp(e + clamp(d, -0.2, 0.2) * u_amount * 2.5, 0.0, 1.0));
}`,
};

const TO_YCC = `
vec4 frag(vec2 uv) {
  ivec2 p = ivec2(gl_FragCoord.xy), q = (p / 2) * 2, top = textureSize(uTex, 0) - 1;
  vec3 e = toS(min(texelFetch(uTex, p, 0).rgb, 1.0)), a = vec3(0.0);
  for (int i = 0; i < 4; i++) a += toS(min(texelFetch(uTex, min(q + ivec2(i & 1, i >> 1), top), 0).rgb, 1.0)) * 0.25;
  return vec4(dot(e, vec3(0.299, 0.587, 0.114)) - 0.5,
    dot(a, vec3(-0.1687, -0.3313, 0.5)), dot(a, vec3(0.5, -0.4187, -0.0813)), 1.0);
}`;

/** One direction of an 8x8 cosine transform, the same one JPEG uses. */
const DCT = `uniform float uVertical, uInverse, uQuant;
const int Q[64] = int[64](16,11,10,16,24,40,51,61,12,12,14,19,26,58,60,55,14,13,16,24,40,57,69,56,14,17,22,29,51,87,80,62,
  18,22,37,56,68,109,103,77,24,35,55,64,81,104,113,92,49,64,78,87,103,121,120,101,72,92,95,98,112,100,103,99);
float basis(int k, int n) {
  return (k == 0 ? 0.35355339 : 0.5) * cos((2.0 * float(n) + 1.0) * float(k) * 0.19634954);
}
vec4 frag(vec2 uv) {
  ivec2 p = ivec2(gl_FragCoord.xy), b = (p / 8) * 8, o = p - b, top = textureSize(uTex, 0) - 1;
  vec3 s = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    ivec2 at = uVertical > 0.5 ? ivec2(p.x, b.y + i) : ivec2(b.x + i, p.y);
    int here = uVertical > 0.5 ? o.y : o.x;
    s += texelFetch(uTex, min(at, top), 0).rgb * (uInverse > 0.5 ? basis(i, here) : basis(here, i));
  }
  if (uQuant > 0.0) {
    float q = float(Q[o.y * 8 + o.x]) / 255.0 * uQuant;
    float r = float(o.x + o.y == 0 ? 17 : min(99, 18 + 14 * (o.x + o.y))) / 255.0 * uQuant;
    s = vec3(round(s.x / q) * q, round(s.yz / r) * r);
  }
  return vec4(s, 1.0);
}`;

const FROM_YCC = `
vec4 frag(vec2 uv) {
  vec3 y = texture(uTex, uv).rgb; y.x += 0.5;
  return vec4(toL(clamp(vec3(y.x + 1.402 * y.z, y.x - 0.34414 * y.y - 0.71414 * y.z, y.x + 1.772 * y.y), 0.0, 1.0)), 1.0);
}`;

export const compress: EffectDef = {
  id: 'compress', name: 'Low-res JPEG', group: 'Digital',
  params: [
    range('size', 'Resolution', 960, 96, 1600),
    amount('damage', 'Compression', 0.4),
    amount('pixels', 'Hard pixels', 0),
  ],
  aux(input, p, t) {
    const k = Math.min(1, Number(p.size) / Math.max(t.w, t.h));
    // Whole blocks only: a cut-off block would lose part of its picture.
    const blocks = (n: number) => Math.max(8, Math.round((n * k) / 8) * 8);
    const small = t.shrink(input, blocks(t.w), blocks(t.h));
    // The transform needs negative numbers; without float targets only the resolution drops.
    if (!t.float || Number(p.damage) <= 0) return [small];
    const { w, h } = small;
    const steps: Array<[string, Record<string, number>]> = [
      [TO_YCC, {}],
      [DCT, { uVertical: 0, uInverse: 0, uQuant: 0 }],
      [DCT, { uVertical: 1, uInverse: 0, uQuant: 0.1 + Number(p.damage) ** 2 * 6 }],
      [DCT, { uVertical: 1, uInverse: 1, uQuant: 0 }],
      [DCT, { uVertical: 0, uInverse: 1, uQuant: 0 }],
      [FROM_YCC, {}],
    ];
    let current = small;
    for (const [body, uniforms] of steps) {
      const next = t.pass(body, { uTex: current, ...uniforms }, w, h);
      t.release(current);
      current = next;
    }
    return [current];
  },
  shader: `
uniform float u_pixels;
vec3 effect(vec2 uv, vec3 c) {
  vec2 s = vec2(textureSize(uAux0, 0)), p = uv * s - 0.5, i = floor(p), f = p - i;
  float k = mix(1.0, 24.0, u_pixels);
  f = clamp((f - 0.5) * k + 0.5, 0.0, 1.0);
  return texture(uAux0, (i + 0.5 + f) / s).rgb;
}`,
};

const BAYER = `const int B[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
vec3 fewer(vec3 c, ivec2 p, float levels, float dither) {
  float t = (float(B[p.y * 4 + p.x]) + 0.5) / 16.0 - 0.5, n = floor(levels) - 1.0;
  return toL(clamp(floor(toS(c) * n + 0.5 + t * dither) / n, 0.0, 1.0));
}`;

export const pixelArt: EffectDef = {
  id: 'pixelArt', name: 'Pixel art', group: 'Digital',
  params: [
    range('across', 'Pixels across', 160, 32, 480),
    range('levels', 'Shades per channel', 6, 2, 32),
    amount('dither', 'Dither', 0.7),
  ],
  aux(input, p, t) {
    const k = Math.min(1, Math.round(Number(p.across)) / Math.max(t.w, t.h));
    return [t.shrink(input, Math.max(1, Math.round(t.w * k)), Math.max(1, Math.round(t.h * k)))];
  },
  shader: `
uniform float u_levels, u_dither;
${BAYER}
vec3 cell(ivec2 p, ivec2 size) {
  p = clamp(p, ivec2(0), size - 1);
  return fewer(texelFetch(uAux0, p, 0).rgb, p & 3, u_levels, u_dither);
}
vec3 effect(vec2 uv, vec3 c) {
  // Cells rarely line up with the picture's own pixels, so edges are smoothed over exactly one of those.
  ivec2 size = textureSize(uAux0, 0);
  vec2 p = uv * vec2(size) - 0.5, i = floor(p);
  vec2 f = clamp((p - i - 0.5) * uRes / vec2(size) + 0.5, 0.0, 1.0);
  ivec2 at = ivec2(i);
  return mix(mix(cell(at, size), cell(at + ivec2(1, 0), size), f.x), mix(cell(at + ivec2(0, 1), size), cell(at + 1, size), f.x), f.y);
}`,
};

export const depth: EffectDef = {
  id: 'depth', name: 'Color depth', group: 'Digital',
  params: [
    range('levels', 'Shades per channel', 24, 2, 64),
    amount('dither', 'Dither', 0.5),
    range('size', 'Dither size', 0.003, 0.001, 0.015, 1000, 1),
  ],
  shader: `
uniform float u_levels, u_dither, u_size;
${BAYER}
vec3 effect(vec2 uv, vec3 c) {
  ivec2 p = ivec2(floor(sq(uv) / u_size)) & 3;
  return fewer(c, p, u_levels, u_dither);
}`,
};
