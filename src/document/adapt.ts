import type { Layer } from '../engine/types';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/** Measures a photo and returns the layer that brings it near an average exposure and white
 *  balance, so a core suits it. Ordinary photos come back unchanged. `data` is RGBA bytes. */
export function measureAdapt(data: Uint8ClampedArray): Layer {
  const lumas: number[] = [];
  let r = 0, g = 0, b = 0, neutral = 0;
  for (let i = 0; i < data.length; i += 4) {
    const [x, y, z] = [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255];
    const l = 0.2126 * x + 0.7152 * y + 0.0722 * z;
    lumas.push(l);
    // Only fairly grey pixels say anything about the light; an orange cup is just orange.
    if (Math.max(x, y, z) - Math.min(x, y, z) < 0.22 && l > 0.15 && l < 0.92) {
      r += toLinear(x); g += toLinear(y); b += toLinear(z); neutral++;
    }
  }
  lumas.sort((p, q) => p - q);
  const at = (q: number) => lumas[Math.floor(q * (lumas.length - 1))];
  const middle = lumas.reduce((sum, l) => sum + l, 0) / lumas.length * 0.5 + at(0.5) * 0.5;

  const aim = clamp(middle, 0.34, 0.62);
  const stops = Math.log2(toLinear(aim) / Math.max(toLinear(middle), 0.004)) * 0.75;
  const exposure = clamp(stops, -1, 2);
  // Stretch only pictures that are clearly flat, and not all the way.
  const low = Math.max(0, at(0.01) - 0.12) * 0.7;
  const high = 1 - Math.max(0, 0.8 - at(0.99)) * (exposure > 0.1 ? 0 : 0.6);

  const params: Layer['params'] = { exposure, low: clamp(low, 0, 0.3), high: clamp(high, 0.6, 1), red: 1, blue: 1 };
  if (neutral > lumas.length * 0.08) {
    const correct = (channel: number) => {
      const ratio = Math.log2(g / channel);
      const beyond = Math.sign(ratio) * Math.max(0, Math.abs(ratio) - 0.15);
      return 2 ** clamp(beyond * 0.6, -0.5, 0.5);
    };
    params.red = correct(r);
    params.blue = correct(b);
  }
  return { key: 'adapt', effect: 'adapt', on: true, opacity: 1, blend: 'normal', mask: null, params };
}
