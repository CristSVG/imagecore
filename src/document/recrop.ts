import { formatStrokes, parseStrokes } from '../engine/brush';
import { maskTypes, type Mask } from '../engine/masks';
import type { Layer } from '../engine/types';
import { cropMatrix, croppedSize, type Crop } from './crop';
import type { Doc } from './document';
import { cleanParams } from './values';

/** Changes the crop and moves every mask along, so it stays on the same part of the photo. */
export function withCrop(doc: Doc, crop: Crop, photo: { w: number; h: number }): Doc {
  if (JSON.stringify(crop) === JSON.stringify(doc.crop)) return doc;
  const from = croppedSize(doc.crop, photo.w, photo.h), to = croppedSize(crop, photo.w, photo.h);
  const [a, b, c, d, e, f] = cropMatrix(doc.crop, photo.w, photo.h, from.w, from.h);
  const [A, B, C, D, E, F] = cropMatrix(crop, photo.w, photo.h, to.w, to.h);
  const det = a * d - b * c;
  const turn = (x: number, y: number): [number, number] => {
    const u = (d * x - c * y) / det, v = (a * y - b * x) / det;
    return [A * u + C * v, B * u + D * v];
  };
  const point = (x: number, y: number): [number, number] => {
    const [u, v] = turn(x * from.w - e, y * from.h - f);
    return [(u + E) / to.w, (v + F) / to.h];
  };
  const grow = (Math.hypot(...turn(1, 0)) * Math.min(from.w, from.h)) / Math.min(to.w, to.h);
  const sideways = (crop.turns - doc.crop.turns) % 2 !== 0;

  const move = (mask: Mask): Mask => {
    const p = { ...mask.params }, n = (key: string) => Number(p[key]);
    if (mask.type === 'brush') {
      p.strokes = formatStrokes(parseStrokes(String(p.strokes)).map((s) => ({ ...s, size: s.size * grow, points: s.points.map(([x, y]) => point(x, y)) })));
    }
    if (mask.type === 'linear' || mask.type === 'radial') [p.x, p.y] = point(n('x'), n('y'));
    if (mask.type === 'linear') {
      const rad = (n('angle') * Math.PI) / 180;
      const [x, y] = turn(Math.sin(rad), -Math.cos(rad));
      p.angle = (Math.atan2(x, -y) * 180) / Math.PI;
      p.feather = n('feather') * grow;
    }
    if (mask.type === 'radial') {
      const stretch = n('stretch');
      p.size = n('size') * grow * (sideways ? stretch : 1);
      if (sideways) p.stretch = 1 / stretch;
    }
    return { ...mask, params: cleanParams(maskTypes[mask.type].params, p) };
  };
  const layers = (list: Layer[]) => list.map((l) => (l.mask ? { ...l, mask: move(l.mask) } : l));
  return { ...doc, crop, layers: layers(doc.layers), mix: doc.mix && { ...doc.mix, layers: layers(doc.mix.layers) } };
}
