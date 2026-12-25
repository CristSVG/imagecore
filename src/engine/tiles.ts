export type Rect = { x: number; y: number; w: number; h: number };

export function planTiles(w: number, h: number, size: number): Rect[] {
  const tiles: Rect[] = [];
  for (let y = 0; y < h; y += size) {
    for (let x = 0; x < w; x += size) {
      tiles.push({ x, y, w: Math.min(size, w - x), h: Math.min(size, h - y) });
    }
  }
  return tiles;
}

/** The part of a w by h image that `rect` needs, with room around it for shaders to read.
 *  Never empty: a rectangle wholly outside gets the nearest pixels. */
export function withMargin(rect: Rect, margin: number, w: number, h: number): Rect {
  const clamp = (v: number, max: number) => Math.min(max, Math.max(0, v));
  const x = clamp(rect.x - margin, w - 1);
  const y = clamp(rect.y - margin, h - 1);
  return {
    x, y,
    w: Math.max(x + 1, clamp(rect.x + rect.w + margin, w)) - x,
    h: Math.max(y + 1, clamp(rect.y + rect.h + margin, h)) - y,
  };
}

/** Scales a size down so its long side is at most `max`. Never enlarges. */
export function fitWithin(w: number, h: number, max: number): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}
