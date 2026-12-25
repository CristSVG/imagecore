/** How a photo is turned, straightened and cut before any effect sees it. */
export type Crop = {
  /** Quarter turns clockwise. */
  turns: number;
  flip: boolean;
  /** Straightening in degrees. The picture grows just enough to leave no empty corners. */
  angle: number;
  /** The kept part, 0..1 of the turned picture. */
  x: number; y: number; w: number; h: number;
};

export const noCrop = (): Crop => ({ turns: 0, flip: false, angle: 0, x: 0, y: 0, w: 1, h: 1 });

export const turnedSize = (crop: Crop, w: number, h: number) => (crop.turns % 2 ? { w: h, h: w } : { w, h });

export function croppedSize(crop: Crop, w: number, h: number) {
  const turned = turnedSize(crop, w, h);
  return { w: Math.max(1, Math.round(turned.w * crop.w)), h: Math.max(1, Math.round(turned.h * crop.h)) };
}

/** Canvas matrix [a, b, c, d, e, f] from pixels of an iw by ih picture to a w by h result. */
export function cropMatrix(crop: Crop, iw: number, ih: number, w: number, h: number): [number, number, number, number, number, number] {
  const { w: tw, h: th } = turnedSize(crop, iw, ih);
  const rad = (crop.angle * Math.PI) / 180;
  const c = Math.abs(Math.cos(rad)), s = Math.abs(Math.sin(rad));
  const cover = Math.max(c + (s * th) / tw, c + (s * tw) / th);
  const quarter = (((crop.turns % 4) + 4) % 4) * (Math.PI / 2);
  const cq = Math.round(Math.cos(quarter)), sq = Math.round(Math.sin(quarter));
  const f = crop.flip ? -1 : 1;
  const cr = Math.cos(rad) * cover, sr = Math.sin(rad) * cover;
  // rotate(angle) * scale(flip) * rotate(quarter)
  const a = cr * f * cq - sr * sq, b = sr * f * cq + cr * sq;
  const cc = -cr * f * sq - sr * cq, d = -sr * f * sq + cr * cq;
  const kx = w / (crop.w * tw), ky = h / (crop.h * th);
  const e = tw / 2 - crop.x * tw - (a * iw) / 2 - (cc * ih) / 2;
  const g = th / 2 - crop.y * th - (b * iw) / 2 - (d * ih) / 2;
  return [a * kx, b * ky, cc * kx, d * ky, e * kx, g * ky];
}
