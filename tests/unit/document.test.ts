import { describe, expect, it } from 'vitest';
import { cores } from '../../src/cores';
import { measureAdapt } from '../../src/document/adapt';
import { cropMatrix, croppedSize, noCrop } from '../../src/document/crop';
import { coreProblems, createDoc, setVibe, surprise, turnHue } from '../../src/document/document';
import { History } from '../../src/document/history';
import { frameLayout } from '../../src/engine/frame';
import { fitWithin, planTiles, withMargin } from '../../src/engine/tiles';

describe('cores', () => {
  it.each(cores.map((c) => [c.name, c] as const))('%s only uses settings that exist, within range', (_, core) => {
    expect(coreProblems(core)).toEqual([]);
  });

  it.each(cores.map((c) => [c.name, c] as const))('%s has no two vibes driving one setting', (_, core) => {
    const all = core.vibes.flatMap((v) => v.drives.map((d) => `${d.layer}.${d.param}`));
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('vibes', () => {
  it('returns to the recipe at the middle and reaches both ends', () => {
    const doc = createDoc('halo');
    const start = JSON.stringify(doc);
    setVibe(doc, 'halo', 1);
    expect(doc.layers.find((l) => l.key === 'bloom')!.params.amount).toBeCloseTo(0.8);
    setVibe(doc, 'halo', 0);
    expect(doc.layers.find((l) => l.key === 'bloom')!.params.amount).toBeCloseTo(0);
    setVibe(doc, 'halo', 0.5);
    expect(JSON.stringify(doc)).toBe(start);
  });
});

describe('history', () => {
  it('undoes, redoes, ignores repeats and drops redo after a new edit', () => {
    const h = new History('a');
    h.commit('a');
    expect(h.canUndo).toBe(false);
    h.commit('b');
    h.commit('c');
    expect(h.undo()).toBe('b');
    expect(h.undo()).toBe('a');
    expect(h.undo()).toBeNull();
    expect(h.redo()).toBe('b');
    h.commit('d');
    expect(h.canRedo).toBe(false);
    expect(h.undo()).toBe('b');
  });
});

describe('tiles', () => {
  it('covers every pixel exactly once', () => {
    const tiles = planTiles(1000, 700, 256);
    expect(tiles.reduce((s, t) => s + t.w * t.h, 0)).toBe(1000 * 700);
    expect(Math.max(...tiles.map((t) => t.x + t.w))).toBe(1000);
    expect(Math.max(...tiles.map((t) => t.y + t.h))).toBe(700);
  });

  it('adds a margin inside the image, and finds something for a tile that is all frame', () => {
    expect(withMargin({ x: 256, y: 0, w: 256, h: 256 }, 40, 1000, 700)).toEqual({ x: 216, y: 0, w: 336, h: 296 });
    const { w, h } = withMargin({ x: -300, y: 900, w: 256, h: 256 }, 40, 1000, 700);
    expect(w).toBeGreaterThan(0);
    expect(h).toBeGreaterThan(0);
  });

  it('fits without enlarging', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ w: 1600, h: 1200 });
    expect(fitWithin(300, 200, 1600)).toEqual({ w: 300, h: 200 });
  });
});

describe('crop', () => {
  const apply = ([a, b, c, d, e, f]: number[], x: number, y: number) => [a * x + c * y + e, b * x + d * y + f];

  it('leaves an untouched photo alone', () => {
    expect(cropMatrix(noCrop(), 400, 300, 400, 300).map((v) => +v.toFixed(9) + 0)).toEqual([1, 0, 0, 1, 0, 0]);
  });

  it('turns clockwise: the top left corner goes to the top right', () => {
    const crop = { ...noCrop(), turns: 1 };
    expect(croppedSize(crop, 400, 300)).toEqual({ w: 300, h: 400 });
    const [x, y] = apply(cropMatrix(crop, 400, 300, 300, 400), 0, 0);
    expect(x).toBeCloseTo(300);
    expect(y).toBeCloseTo(0);
  });

  it.each([[0, 12, false], [1, -30, true], [2, 30, false], [3, 7, true]])('has no empty corners at %i turns and %i degrees', (turns, angle, flip) => {
    const crop = { ...noCrop(), turns, angle, flip };
    const { w, h } = croppedSize(crop, 400, 300);
    const [a, b, c, d, e, f] = cropMatrix(crop, 400, 300, w, h);
    const det = a * d - b * c;
    for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) {
      const sx = (d * (x - e) - c * (y - f)) / det, sy = (a * (y - f) - b * (x - e)) / det;
      expect(sx).toBeGreaterThan(-1e-6);
      expect(sx).toBeLessThan(400 + 1e-6);
      expect(sy).toBeGreaterThan(-1e-6);
      expect(sy).toBeLessThan(300 + 1e-6);
    }
  });
});

describe('adapt', () => {
  const picture = (f: (t: number) => number[]) =>
    new Uint8ClampedArray(Array.from({ length: 1000 }, (_, i) => [...f(i / 999), 255]).flat());

  it('leaves an ordinary photo alone, lifts a dark one and lowers a bright one', () => {
    const exposure = (from: number, to: number) => Number(measureAdapt(picture((t) => Array(3).fill(from + t * (to - from)))).params.exposure);
    expect(exposure(0, 255)).toBeCloseTo(0);
    expect(exposure(0, 70)).toBeGreaterThan(0.5);
    expect(exposure(150, 255)).toBeLessThan(-0.1);
  });

  it('cools a warm cast but keeps a warm subject', () => {
    const cast = measureAdapt(picture((t) => [60 + t * 160, 50 + t * 135, 40 + t * 105])).params;
    expect(Number(cast.blue)).toBeGreaterThan(1.05);
    const subject = measureAdapt(picture((t) => [120 + t * 130, 40 + t * 60, 10 + t * 20])).params;
    expect(subject.blue).toBe(1);
  });

  it('survives an all-black photo', () => {
    for (const v of Object.values(measureAdapt(picture(() => [0, 0, 0])).params)) expect(Number.isFinite(v)).toBe(true);
  });
});

describe('surprise', () => {
  it('stays in range and leaves locked, text, frame and intensity settings alone', () => {
    for (const core of cores) {
      const doc = createDoc(core.id);
      doc.intensity = 0.6;
      const [first] = core.vibes;
      const layer = doc.layers[0].key;
      const before = structuredClone(doc);
      surprise(doc, { vibes: new Set([first.id]), layers: new Set([layer]) });
      expect(doc.vibes[first.id]).toBe(0.5);
      expect(doc.intensity).toBe(0.6);
      expect(doc.layers[0]).toEqual(before.layers[0]);
      const keep = (d: typeof doc) => d.layers.filter((l) => ['stamp', 'frame'].includes(l.effect));
      expect(keep(doc)).toEqual(keep(before));
      expect(doc).not.toEqual(before);
      const layers = doc.layers.map(({ key, effect, params }) => ({ key, effect, params }));
      expect(coreProblems({ ...core, layers })).toEqual([]);
    }
  });

  it('turns hue and comes back', () => {
    expect(turnHue('#ff0000', 120)).toBe('#00ff00');
    expect(turnHue('#808080', 90)).toBe('#808080');
    expect(turnHue('#1f4a5c', 360)).toBe('#1f4a5c');
  });
});

describe('frame', () => {
  it('adds borders around the photo, scaled to its short side', () => {
    expect(frameLayout({ width: 0.1, bottom: 0.2 }, 400, 300)).toEqual({ w: 460, h: 420, x: 30, y: 30 });
    expect(frameLayout(undefined, 400, 300)).toEqual({ w: 400, h: 300, x: 0, y: 0 });
  });
});
