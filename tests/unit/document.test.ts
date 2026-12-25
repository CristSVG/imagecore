import { describe, expect, it } from 'vitest';
import { cores } from '../../src/cores';
import { coreProblems, createDoc, setVibe } from '../../src/document/document';
import { History } from '../../src/document/history';
import { fitWithin, planTiles } from '../../src/engine/tiles';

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
  it('covers every pixel exactly once and keeps margins inside the image', () => {
    const w = 1000, h = 700;
    const tiles = planTiles(w, h, 256, 40);
    expect(tiles.reduce((s, t) => s + t.inner.w * t.inner.h, 0)).toBe(w * h);
    for (const { inner, outer } of tiles) {
      expect(outer.x).toBe(Math.max(0, inner.x - 40));
      expect(outer.x + outer.w).toBe(Math.min(w, inner.x + inner.w + 40));
      expect(outer.y).toBeGreaterThanOrEqual(0);
      expect(outer.y + outer.h).toBeLessThanOrEqual(h);
    }
  });

  it('fits without enlarging', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ w: 1600, h: 1200 });
    expect(fitWithin(300, 200, 1600)).toEqual({ w: 300, h: 200 });
  });
});
