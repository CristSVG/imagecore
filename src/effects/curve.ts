export type Point = { x: number; y: number };
export const STRAIGHT = '0,0 1,1';

/** Reads "x,y x,y ...". Anything unusable gives a straight line. */
export function parseCurve(text: string): Point[] {
  const points = text.trim().split(/\s+/).slice(0, 16).map((pair) => {
    const [x, y] = pair.split(',').map(Number);
    return { x, y };
  });
  const ok = points.length >= 2 && points.every(({ x, y }, i) =>
    x >= 0 && x <= 1 && y >= 0 && y <= 1 && (i === 0 || x > points[i - 1].x));
  return ok ? points : [{ x: 0, y: 0 }, { x: 1, y: 1 }];
}

export const formatCurve = (points: Point[]) => points.map((p) => `${+p.x.toFixed(3)},${+p.y.toFixed(3)}`).join(' ');

/** Smooth curve through the points that never overshoots them (Fritsch-Carlson). */
export function sampleCurve(points: Point[], count: number): number[] {
  const n = points.length;
  const slope = points.slice(1).map((p, i) => (p.y - points[i].y) / (p.x - points[i].x));
  const tangent = points.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === n - 1) return slope[n - 2];
    return slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2;
  });
  slope.forEach((s, i) => {
    if (s === 0) { tangent[i] = tangent[i + 1] = 0; return; }
    const a = tangent[i] / s, b = tangent[i + 1] / s, h = Math.hypot(a, b);
    if (h > 3) { tangent[i] = (3 * a * s) / h; tangent[i + 1] = (3 * b * s) / h; }
  });
  return Array.from({ length: count }, (_, k) => {
    const x = k / (count - 1);
    if (x <= points[0].x) return points[0].y;
    if (x >= points[n - 1].x) return points[n - 1].y;
    const i = points.findIndex((p) => p.x > x) - 1;
    const w = points[i + 1].x - points[i].x, t = (x - points[i].x) / w;
    const y = (2 * t ** 3 - 3 * t ** 2 + 1) * points[i].y + (t ** 3 - 2 * t ** 2 + t) * w * tangent[i]
      + (-2 * t ** 3 + 3 * t ** 2) * points[i + 1].y + (t ** 3 - t ** 2) * w * tangent[i + 1];
    return Math.min(1, Math.max(0, y));
  });
}
