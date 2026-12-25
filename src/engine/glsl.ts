import { BLEND_GLSL } from './blend';
import { MASK_GLSL } from './masks';

/** Shared by every fragment shader. `uv` is always image-wide, 0..1, top-left origin,
 *  even while a tile is being rendered: read the picture through src(), never uTex. */
const PRELUDE = `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uTex;
uniform sampler2D uAux0;
uniform sampler2D uAux1;
uniform vec4 uTile;
uniform vec2 uRes;

vec3 src(vec2 uv) { return texture(uTex, (uv - uTile.xy) / uTile.zw).rgb; }

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 toS(vec3 c) {
  c = max(c, 0.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
vec3 toL(vec3 c) {
  c = max(c, 0.0);
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}
vec3 screenAdd(vec3 c, vec3 light) {
  return 1.0 - (1.0 - min(c, 1.0)) * exp(-max(light, 0.0));
}

/** Position measured in short sides, so shapes stay round and sizes match at any resolution. */
vec2 sq(vec2 uv) { return uv * uRes / min(uRes.x, uRes.y); }
/** One output pixel, in short sides. */
float px() { return 1.0 / min(uRes.x, uRes.y); }

uvec3 pcg(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
vec3 hash3(ivec2 p, float seed) {
  return vec3(pcg(uvec3(uint(p.x + 40000), uint(p.y + 40000), uint(int(seed) + 7)))) / 4294967295.0;
}
float hash1(float n, float seed) { return hash3(ivec2(int(floor(n)), 13), seed).x; }
float noise1(float x, float seed) {
  float i = floor(x), f = x - i;
  return mix(hash1(i, seed), hash1(i + 1.0, seed), f * f * (3.0 - 2.0 * f));
}
vec3 noise3(vec2 p, float seed) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  ivec2 c = ivec2(i);
  return mix(
    mix(hash3(c, seed), hash3(c + ivec2(1, 0), seed), f.x),
    mix(hash3(c + ivec2(0, 1), seed), hash3(c + ivec2(1, 1), seed), f.x), f.y);
}
float fbm(vec2 p, float seed) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * noise3(p, seed + float(i)).x; p = p * 2.03 + 17.0; a *= 0.5; }
  return s;
}
`;

/** The body defines: vec3 effect(vec2 uv, vec3 c). Colour is linear light. */
export const effectShader = (body: string) => `${PRELUDE}
${MASK_GLSL}
${BLEND_GLSL}
uniform sampler2D uPhoto;
uniform float uOpacity;
uniform vec2 uOrigin;
${body}
void main() {
  // From whole pixel numbers, so a pixel gets the same position whichever tile it is drawn in.
  vec2 uv = (uOrigin + gl_FragCoord.xy) / uRes;
  vec3 c = src(uv);
  float m = uMask > 0.5 ? maskAt(uv, texture(uPhoto, (uv - uTile.xy) / uTile.zw).rgb) : 1.0;
  outColor = vec4(max(mix(c, blended(c, effect(uv, c)), uOpacity * m), 0.0), 1.0);
}`;

/** The body defines: vec4 frag(vec2 uv). Used for helper textures and the final composite. */
export const passShader = (body: string) => `${PRELUDE}
${body}
void main() { outColor = frag(vUv); }`;

export const VERTEX = `#version 300 es
out vec2 vUv;
uniform float uFlip;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p.x, p.y * uFlip, 0.0, 1.0);
}`;

export const COPY = `vec4 frag(vec2 uv) { return texture(uTex, uv); }`;

/** Averages a 4x4 area, for halving without shimmer. */
export const HALVE = `vec4 frag(vec2 uv) {
  vec2 t = 1.0 / vec2(textureSize(uTex, 0));
  return 0.25 * (texture(uTex, uv + t * vec2(-1, -1)) + texture(uTex, uv + t * vec2(1, -1))
    + texture(uTex, uv + t * vec2(-1, 1)) + texture(uTex, uv + t * vec2(1, 1)));
}`;

export const GAUSS = `uniform vec2 uDir; uniform float uSigma;
vec4 frag(vec2 uv) {
  vec4 sum = texture(uTex, uv); float total = 1.0;
  int n = int(ceil(uSigma * 3.0));
  for (int i = 1; i <= n; i++) {
    float w = exp(-0.5 * float(i * i) / (uSigma * uSigma));
    sum += w * (texture(uTex, uv + uDir * float(i)) + texture(uTex, uv - uDir * float(i)));
    total += 2.0 * w;
  }
  return sum / total;
}`;

export const COMPOSITE = `${MASK_GLSL}
uniform sampler2D uOrig, uBase, uMixed;
uniform float uIntensity, uMix, uSplit, uFramed; uniform vec4 uView; uniform vec2 uOutX;
uniform float u_corners, u_roughness, u_texture, u_style, u_width; uniform vec3 u_color;
vec4 frag(vec2 v) {
  vec2 uv = uView.xy + v * uView.zw;
  vec2 t = (uv - uTile.xy) / uTile.zw;
  // The look fades toward uBase, which already carries the text, so text never turns see-through.
  vec3 a = toS(clamp(texture(uBase, t).rgb, 0.0, 1.0));
  vec3 b = toS(clamp(texture(uTex, t).rgb, 0.0, 1.0));
  if (uMix > 0.0) b = mix(b, toS(clamp(texture(uMixed, t).rgb, 0.0, 1.0)), uMix);
  bool original = uOutX.x + v.x * uOutX.y < uSplit;
  vec3 c = original ? toS(clamp(texture(uOrig, t).rgb, 0.0, 1.0)) : mix(a, b, uIntensity);
  vec3 n = hash3(ivec2(floor(uv * uRes)), 91.0) - 0.5;
  if (uMask > 0.5) c = mix(vec3(luma(c)) * 0.75, vec3(1.0, 0.25, 0.35) * (0.35 + 0.65 * luma(c)), maskAt(uv, texture(uOrig, t).rgb) * 0.75);
  if (!original) c += n / 255.0 * step(0.001, uIntensity);
  if (uFramed > 0.5) {
    float s = min(uRes.x, uRes.y), r = u_corners * 0.2 * s;
    vec2 p = uv * uRes, q = abs(p - uRes * 0.5) - uRes * 0.5 + r;
    if (u_style > 3.5) { // Scalloped: a whole number of small waves per side, so they meet evenly at the corners.
      q += (1.0 - abs(sin(p / uRes * floor(uRes / (0.035 * s) + 0.5) * 3.14159265)).yx) * 0.014 * s;
    }
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    vec2 w = p / s;
    d += (noise3(w * 60.0, 3.0).x * 0.7 + noise3(w * 240.0, 4.0).x * 0.3) * u_roughness * 0.02 * s;
    vec3 paper = u_color + (noise3(w * 300.0, 5.0).x - 0.5) * 0.07 * u_texture + (fbm(w * 5.0, 6.0) - 0.47) * 0.1 * u_texture;
    paper *= 1.0 - 0.22 * exp(-max(d, 0.0) / (0.004 * s));
    float border = u_width * s;
    if (u_style > 0.5 && u_style < 1.5) { // Film strip: holes along both long sides.
      bool wide = uRes.x >= uRes.y;
      vec2 a = wide ? p : p.yx, full = wide ? uRes : uRes.yx;
      float len = full.x + 2.0 * border, pitch = len / max(2.0, floor(len / (border * 0.62) + 0.5));
      vec2 h = vec2(mod(a.x + border, pitch) - pitch * 0.5, (a.y < full.y * 0.5 ? -a.y : a.y - full.y) - border * 0.52);
      vec2 k = abs(h) - vec2(0.17, 0.24) * border + 0.07 * border;
      float hole = length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - 0.07 * border;
      paper = mix(vec3(0.97, 0.96, 0.93), paper, smoothstep(-0.75, 0.75, hole));
    } else if (u_style > 1.5 && u_style < 2.5) {
      float at = abs(d - border * 0.28) - max(0.5, 0.0016 * s);
      paper = mix(paper * 0.35, paper, smoothstep(-0.5, 0.75, at));
    }
    c = mix(c, paper, smoothstep(-0.75, 0.75, d));
    if (u_style > 2.5 && u_style < 3.5) { // Photo corners: a paper pocket over each corner.
      vec2 e = min(p, uRes - p);
      float pocket = max((e.x + e.y - 0.13 * s) * 0.7071, -min(e.x, e.y) - 0.012 * s);
      vec3 card = vec3(0.09, 0.08, 0.075) * (1.0 + (noise3(w * 200.0, 7.0).x - 0.5) * 0.4);
      card += 0.12 * smoothstep(0.004 * s, 0.0, abs(pocket + 0.004 * s));
      c *= 1.0 - 0.35 * exp(-max(pocket, 0.0) / (0.006 * s));
      c = mix(card, c, smoothstep(-0.75, 0.75, pocket));
    }
  }
  return vec4(c, 1.0);
}`;
