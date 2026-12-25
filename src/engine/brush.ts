/** One pass of the brush. Points are 0..1 of the photo, and may lie outside it. */
export type Stroke = { erase: boolean; /** Radius, as a fraction of the short side. */ size: number; soft: number; points: Array<[number, number]> };

const GRID = 2000;
const MAX_TEXT = 200_000;

/** Strokes travel as text: "p<size>/<soft>:x,y x,y;e..." in whole numbers, which keeps undo and files small. */
export const formatStrokes = (strokes: Stroke[]) => strokes.map((s) =>
  `${s.erase ? 'e' : 'p'}${Math.min(999, Math.max(1, Math.round(s.size * 1000)))}/${Math.round(s.soft * 100)}:${s.points.map((p) => p.map((v) => Math.round(v * GRID)).join(',')).join(' ')}`).join(';');

export function parseStrokes(text: string): Stroke[] {
  if (!text || text.length > MAX_TEXT) return [];
  return text.split(';').flatMap((part): Stroke[] => {
    const match = /^([pe])(\d{1,3})\/(\d{1,3}):(-?\d{1,5},-?\d{1,5}(?: -?\d{1,5},-?\d{1,5})*)$/.exec(part);
    if (!match || match[2] === '0') return [];
    const points = match[4].split(' ').map((p) => p.split(',').map((v) => Number(v) / GRID) as [number, number]);
    return [{ erase: match[1] === 'e', size: Number(match[2]) / 1000, soft: Math.min(1, Number(match[3]) / 100), points }];
  });
}

/** Adds a point to the stroke being painted. Points closer than the brush needs are skipped. */
export function extendStroke(text: string, x: number, y: number, aspect: number): string {
  const strokes = parseStrokes(text);
  const stroke = strokes.at(-1);
  if (!stroke) return text;
  const [px, py] = stroke.points.at(-1)!;
  const apart = Math.hypot((x - px) * Math.max(1, aspect), (y - py) * Math.max(1, 1 / aspect));
  if (apart < Math.max(0.002, stroke.size * 0.12)) return text;
  const longer = `${text} ${Math.round(x * GRID)},${Math.round(y * GRID)}`;
  return longer.length > MAX_TEXT ? text : longer;
}

export function drawStrokes(text: string, w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  for (const { erase, size, soft, points } of parseStrokes(text)) {
    const r = Math.max(0.75, size * Math.min(w, h));
    const dab = document.createElement('canvas');
    dab.width = dab.height = Math.ceil(r * 2) + 2;
    const d = dab.getContext('2d')!, mid = dab.width / 2;
    const fade = d.createRadialGradient(mid, mid, r * Math.min(0.98, 1 - soft), mid, mid, r);
    // Dabs overlap, which hardens the edge again, so each one falls off faster than it should look.
    for (const t of [0, 0.25, 0.5, 0.75, 1]) fade.addColorStop(t, `rgb(255 255 255 / ${(1 - t) ** 2})`);
    d.fillStyle = fade;
    d.fillRect(0, 0, dab.width, dab.height);
    g.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
    const put = (x: number, y: number) => g.drawImage(dab, x - mid, y - mid);
    let [ax, ay] = [points[0][0] * w, points[0][1] * h];
    put(ax, ay);
    for (const [nx, ny] of points.slice(1)) {
      const bx = nx * w, by = ny * h, steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (r * 0.2)));
      for (let i = 1; i <= steps; i++) put(ax + ((bx - ax) * i) / steps, ay + ((by - ay) * i) / steps);
      [ax, ay] = [bx, by];
    }
  }
  return canvas;
}
