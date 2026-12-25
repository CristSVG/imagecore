/** A color table: size^3 RGB values, red changing fastest, for sRGB input. */
export type Lut = { id: string; name: string; size: number; data: Float32Array };

const MAX_SIZE = 33;
const known = new Map<string, Lut>();

export const findLut = (id: string) => known.get(id);
export const rememberLut = (lut: Lut) => void known.set(lut.id, lut);

export class LutError extends Error {}

/** Reads a .cube file, one- or three-dimensional. */
export function parseCube(text: string, fileName: string): Lut {
  let size = 0, flat = 0, name = fileName.replace(/\.cube$/i, '');
  let low = [0, 0, 0], high = [1, 1, 1];
  const values: number[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const [word, ...rest] = line.split(/\s+/);
    if (word === 'TITLE') name = line.slice(5).trim().replace(/^"|"$/g, '') || name;
    else if (word === 'LUT_3D_SIZE') size = Number(rest[0]);
    else if (word === 'LUT_1D_SIZE') flat = Number(rest[0]);
    else if (word === 'DOMAIN_MIN') low = rest.map(Number);
    else if (word === 'DOMAIN_MAX') high = rest.map(Number);
    else if (/^[-+.\d]/.test(word)) values.push(Number(word), Number(rest[0]), Number(rest[1]));
  }
  const rows = size ? size ** 3 : flat;
  const valid = Number.isInteger(rows) && rows >= 2 && size <= 129 && flat <= 65536 && values.length === rows * 3
    && values.every(Number.isFinite) && [...low, ...high].every(Number.isFinite) && low.every((l, i) => high[i] > l);
  if (!valid) throw new LutError(`"${fileName}" is not a complete .cube file.`);

  const inside = (v: number, c: number) => Math.min(1, Math.max(0, (v - low[c]) / (high[c] - low[c])));
  const at = (r: number, g: number, b: number, c: number) => values[(r + g * size + b * size * size) * 3 + c];
  const read = size
    ? (rgb: number[], c: number) => {
      const p = rgb.map((v, i) => inside(v, i) * (size - 1));
      const i = p.map((v) => Math.min(size - 2, Math.floor(v)));
      let sum = 0;
      for (let k = 0; k < 8; k++) {
        const o = [k & 1, (k >> 1) & 1, k >> 2];
        const w = o.reduce((m, on, a) => m * (on ? p[a] - i[a] : 1 - p[a] + i[a]), 1);
        if (w) sum += w * at(i[0] + o[0], i[1] + o[1], i[2] + o[2], c);
      }
      return sum;
    }
    : (rgb: number[], c: number) => {
      const p = inside(rgb[c], c) * (flat - 1), i = Math.min(flat - 2, Math.floor(p));
      return values[i * 3 + c] * (1 - p + i) + values[(i + 1) * 3 + c] * (p - i);
    };

  const n = size ? Math.min(size, MAX_SIZE) : MAX_SIZE;
  const data = new Float32Array(n ** 3 * 3);
  let o = 0;
  for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) {
    for (let c = 0; c < 3; c++) data[o++] = read([r / (n - 1), g / (n - 1), b / (n - 1)], c);
  }
  return createLut(name.slice(0, 60), n, data);
}

/** The id comes from the contents, so the same table is never stored twice. */
export function createLut(name: string, size: number, data: Float32Array): Lut {
  let hash = 0x811c9dc5;
  for (const v of data) hash = Math.imul(hash ^ Math.round(v * 65535), 0x01000193) >>> 0;
  return { id: `lut-${size}-${hash.toString(16)}`, name, size, data };
}

/** Lays the table out as one row of blue slices, for a texture. */
export function lutPixels(lut: Lut | undefined): { pixels: Float32Array; size: number } {
  const size = lut?.size ?? 2;
  const pixels = new Float32Array(size ** 3 * 4);
  for (let b = 0; b < size; b++) for (let g = 0; g < size; g++) for (let r = 0; r < size; r++) {
    const to = (g * size * size + b * size + r) * 4, from = (b * size * size + g * size + r) * 3;
    pixels.set(lut ? lut.data.subarray(from, from + 3) : [r, g, b], to);
    pixels[to + 3] = 1;
  }
  return { pixels, size };
}
