import type { EffectDef } from '../engine/types';
import { amount, choice, color, range, text } from './define';

const SEGMENTS: Record<string, string> = {
  '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd',
  '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g',
};
const HEIGHT = 128;

/** Seven-segment digits, like the ones a camera's date back exposed onto film. */
function drawSegments(value: string): HTMLCanvasElement {
  const w = 62, gap = 24, t = 13, pad = 24, h = HEIGHT - pad * 2;
  const canvas = document.createElement('canvas');
  const widths = [...value].map((ch) => (ch in SEGMENTS ? w + gap : 34));
  canvas.width = widths.reduce((a, b) => a + b, pad * 2);
  canvas.height = HEIGHT;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, canvas.width, HEIGHT);
  g.fillStyle = g.strokeStyle = '#fff';
  g.lineWidth = t;
  g.transform(1, 0, -0.1, 1, pad + 8, pad);
  const m = h / 2, i = t * 0.75;
  const lines: Record<string, number[]> = {
    a: [i, 0, w - i, 0], b: [w, i, w, m - i], c: [w, m + i, w, h - i], d: [i, h, w - i, h],
    e: [0, m + i, 0, h - i], f: [0, i, 0, m - i], g: [i, m, w - i, m],
  };
  [...value].forEach((ch, n) => {
    g.beginPath();
    for (const s of SEGMENTS[ch] ?? '') { const [a, b, c, d] = lines[s]; g.moveTo(a, b); g.lineTo(c, d); }
    g.stroke();
    if (ch === "'") g.fillRect(4, -t / 2, t, h * 0.3);
    if (ch === ':') { g.fillRect(2, h * 0.25, t, t); g.fillRect(2, h * 0.65, t, t); }
    if (ch === '.') g.fillRect(2, h - t / 2, t, t);
    g.translate(widths[n], 0);
  });
  return canvas;
}

function drawFont(value: string, font: string, outline: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d')!;
  g.font = font;
  canvas.width = Math.ceil(g.measureText(value).width) + 48;
  canvas.height = HEIGHT;
  g.font = font;
  g.textBaseline = 'middle';
  g.fillStyle = '#000';
  g.fillRect(0, 0, canvas.width, HEIGHT);
  if (outline) {
    // Blue only: the shader reads it as the dark outline, and red as the letter.
    g.strokeStyle = '#00f';
    g.lineWidth = 14;
    g.lineJoin = 'round';
    g.strokeText(value, 24, HEIGHT / 2);
  }
  g.fillStyle = g.strokeStyle = '#f00';
  if (!outline) { g.lineWidth = 3; g.strokeText(value, 24, HEIGHT / 2); }
  g.fillText(value, 24, HEIGHT / 2);
  return canvas;
}

export const stamp: EffectDef = {
  id: 'stamp', name: 'Date stamp', group: 'Finish', overlay: true,
  params: [
    text('text', 'Text', "'98  7 14"),
    choice('style', 'Style', ['Film date', 'Camcorder', 'Digital']),
    choice('corner', 'Corner', ['Bottom right', 'Bottom left', 'Top right', 'Top left']),
    range('size', 'Size', 0.05, 0.02, 0.15, 1000),
    range('margin', 'Margin', 0.05, 0, 0.2, 500),
    color('color', 'Color', '#ff8a2b'),
    amount('glow', 'Glow', 0.5),
  ],
  aux(_input, p, t) {
    const value = String(p.text) || ' ';
    const style = Number(p.style);
    return [t.upload(
      style === 0 ? drawSegments(value)
        : style === 1 ? drawFont(value, '120px VT323, monospace', true)
          : drawFont(value, '64px Michroma, sans-serif', false),
    )];
  },
  shader: `
uniform float u_corner, u_size, u_margin, u_glow; uniform vec3 u_color;
vec3 effect(vec2 uv, vec3 c) {
  vec2 t = vec2(textureSize(uAux0, 0));
  vec2 size = vec2(u_size * t.x / t.y, u_size), full = sq(vec2(1.0));
  size *= min(1.0, (full.x - u_margin) / size.x);
  float right = 1.0 - mod(u_corner, 2.0), bottom = 1.0 - step(1.5, u_corner);
  vec2 at = mix(vec2(u_margin), full - u_margin - size, vec2(right, bottom));
  vec2 p = (sq(uv) - at) / size;
  if (any(lessThan(p, vec2(0.0))) || any(greaterThan(p, vec2(1.0)))) return c;
  float lod = max(0.0, log2(px() * t.y / size.y));
  vec4 s = textureLod(uAux0, p, lod);
  float halo = textureLod(uAux0, p, 3.5).r;
  c *= 1.0 - max(0.0, s.b - s.r) * 0.85;
  vec3 ink = toL(u_color);
  c = mix(c, ink + 0.15 * u_glow, clamp(s.r, 0.0, 1.0) * 0.95);
  vec2 rim = smoothstep(vec2(0.0), vec2(0.12), p) * smoothstep(vec2(0.0), vec2(0.12), 1.0 - p);
  return screenAdd(c, ink * halo * u_glow * 0.9 * rim.x * rim.y);
}`,
};
