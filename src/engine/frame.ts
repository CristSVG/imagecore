import type { Layer, Params } from './types';

export type Layout = { w: number; h: number; x: number; y: number };

export const findFrame = (layers: Layer[]): Layer | undefined => layers.find((l) => l.effect === 'frame' && l.on);

/** Size of the finished picture, and where the photo sits in it. Borders add to the photo. */
export function frameLayout(params: Params | undefined, w: number, h: number): Layout {
  if (!params) return { w, h, x: 0, y: 0 };
  const short = Math.min(w, h);
  const side = Math.round(Number(params.width) * short);
  const bottom = Math.round((Number(params.width) + Number(params.bottom)) * short);
  return { w: w + side * 2, h: h + side + bottom, x: side, y: side };
}
