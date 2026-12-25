export type Rect = { x: number; y: number; w: number; h: number };
export type Tile = { inner: Rect; outer: Rect };

/** Splits an image into tiles, each with a margin the shaders may read from. */
export function planTiles(w: number, h: number, size: number, margin: number): Tile[] {
  const tiles: Tile[] = [];
  for (let y = 0; y < h; y += size) {
    for (let x = 0; x < w; x += size) {
      const inner = { x, y, w: Math.min(size, w - x), h: Math.min(size, h - y) };
      const ox = Math.max(0, x - margin);
      const oy = Math.max(0, y - margin);
      tiles.push({
        inner,
        outer: {
          x: ox, y: oy,
          w: Math.min(w, x + inner.w + margin) - ox,
          h: Math.min(h, y + inner.h + margin) - oy,
        },
      });
    }
  }
  return tiles;
}

/** Scales a size down so its long side is at most `max`. Never enlarges. */
export function fitWithin(w: number, h: number, max: number): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}
