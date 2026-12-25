import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withCrop } from '../../src/document/recrop';
import { extendStroke, formatStrokes, parseStrokes } from '../../src/engine/brush';
import { crc32, zip } from '../../src/storage/zip';
import { describe, expect, it } from 'vitest';
import { cores } from '../../src/cores';
import { measureAdapt } from '../../src/document/adapt';
import { cropMatrix, croppedSize, noCrop } from '../../src/document/crop';
import { fromLook, packLook, readLook, toLook } from '../../src/document/look';
import { cleanValue } from '../../src/document/values';
import { effects } from '../../src/effects';
import { formatCurve, parseCurve, sampleCurve } from '../../src/effects/curve';
import { parseCube, rememberLut } from '../../src/effects/lut';
import { createMask } from '../../src/engine/masks';
import { lookFromFile, lookFromHash, lookToFile, lookToHash } from '../../src/storage/share';
import { coreProblems, createDoc, mixLayers, newLayer, newLayerIndex, setVibe, surprise, turnHue } from '../../src/document/document';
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

describe('looks', () => {
  const edited = () => {
    const doc = createDoc('camcorder');
    doc.intensity = 0.4;
    doc.layers.push({ ...newLayer('curves', 'curves'), blend: 'screen', opacity: 0.3, mask: { ...createMask('radial'), invert: true } });
    doc.layers.at(-1)!.params.red = '0,0.1 0.5,0.7 1,1';
    doc.mix = { look: 'opal', name: 'Opal', amount: 0.3, layers: createDoc('opal').layers };
    return doc;
  };

  it('every core survives a link', async () => {
    for (const core of cores) {
      const look = toLook(createDoc(core.id), core.name);
      const hash = await lookToHash(look);
      expect(hash.length).toBeLessThan(2000);
      expect(await lookFromHash(hash)).toEqual(look);
    }
  });

  it('masks, blending and a second core survive a link and a file', async () => {
    const look = toLook(edited(), 'Night & "day" \u00e4\u00f6');
    expect(await lookFromHash(await lookToHash(look))).toEqual(look);
    expect(lookFromFile(await lookToFile(look).text()).look).toEqual(look);
    expect(fromLook(look, 'camcorder')).toEqual(edited());
  });

  it('a file carries its LUT', async () => {
    const lut = parseCube('LUT_3D_SIZE 2\n' + '0.25 0.5 0.75\n'.repeat(8), 'flat.cube');
    rememberLut(lut);
    const doc = createDoc('halo');
    doc.layers.push(newLayer('lut', 'lut'));
    doc.layers.at(-1)!.params.table = lut.id;
    const { luts } = lookFromFile(await lookToFile(toLook(doc, 'x')).text());
    expect(luts[0].id).toBe(lut.id);
    expect(luts[0].data[2]).toBeCloseTo(0.75, 4);
  });

  it('rebuilds hostile or damaged data into something safe', () => {
    const look = readLook({
      app: 'imagecore', version: 1, name: ' <b>x</b>  '.repeat(20), core: '__proto__', intensity: 9, vibes: [],
      layers: [
        { effect: 'constructor', key: 'a' }, { effect: 'adapt', key: 'b' }, null, 7,
        { effect: 'light', key: 'same', opacity: -2, blend: 'evil', mask: { type: 'toString' }, params: { exposure: 1e9, contrast: 'NaN' } },
        { effect: 'stamp', key: 'same', params: { text: 'y'.repeat(9999), color: 'url(x)' } },
      ],
    });
    expect(look.name.length).toBeLessThanOrEqual(40);
    expect(look.core).toBeNull();
    expect(look.intensity).toBe(1);
    expect(look.layers.map((l) => l.effect)).toEqual(['light', 'stamp']);
    expect(new Set(look.layers.map((l) => l.key)).size).toBe(2);
    expect(look.layers[0]).toMatchObject({ opacity: 0, blend: 'normal', mask: null, params: { exposure: 3, contrast: 0 } });
    expect(String(look.layers[1].params.text)).toHaveLength(32);
  });

  it('explains links it cannot use', async () => {
    expect(await lookFromHash('#other')).toBeNull();
    const good = await lookToHash(toLook(createDoc('halo'), 'x'));
    await expect(lookFromHash(good.slice(0, 80))).rejects.toThrow('incomplete');
    await expect(lookFromHash('#look=' + 'A'.repeat(30_000))).rejects.toThrow('too large');
    expect(() => readLook({ ...packLook(toLook(createDoc('halo'), 'x')), version: 2 })).toThrow('newer version');
    expect(() => lookFromFile('{}')).toThrow('not an Imagecore look');
  });
});

describe('stack', () => {
  it('puts new effects under closing text and frames', () => {
    const layers = ['light', 'grain', 'stamp', 'frame'].map((e) => newLayer(e, e));
    expect(newLayerIndex(layers)).toBe(2);
    expect(newLayerIndex([])).toBe(0);
  });

  it("mixes in a second core without its text or frame, keeping this look's text", () => {
    const doc = createDoc('camcorder');
    doc.mix = { look: 'instant', name: 'Instant', amount: 0.5, layers: createDoc('instant').layers };
    const effectsUsed = mixLayers(doc).map((l) => l.effect);
    expect(effectsUsed).not.toContain('frame');
    expect(effectsUsed.at(-1)).toBe('stamp');
  });

  it('every default is a value its own setting accepts', () => {
    for (const e of Object.values(effects)) for (const p of e.params) expect(cleanValue(p, p.def), `${e.id}.${p.key}`).toBe(p.def);
  });
});

describe('curves', () => {
  it('a straight curve changes nothing, and points are met exactly without overshoot', () => {
    sampleCurve(parseCurve('0,0 1,1'), 11).forEach((y, i) => expect(y).toBeCloseTo(i / 10));
    const samples = sampleCurve(parseCurve('0,0 0.4,0.9 0.6,0.9 1,1'), 101);
    expect(samples[40]).toBeCloseTo(0.9);
    expect(Math.max(...samples.slice(40, 61))).toBeLessThanOrEqual(0.9 + 1e-9);
    samples.slice(1).forEach((y, i) => expect(y).toBeGreaterThanOrEqual(samples[i] - 1e-9));
  });
  it('falls back to a straight line', () => {
    for (const bad of ['', 'x', '0,0', '1,0 0,1', '0,0 2,1']) expect(formatCurve(parseCurve(bad))).toBe('0,0 1,1');
  });
});

describe('LUT files', () => {
  const identity = (n: number) => {
    const rows = [];
    for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) rows.push([r, g, b].map((v) => v / (n - 1)).join(' '));
    return rows.join('\n');
  };
  it('reads 3D tables, shrinking large ones', () => {
    const lut = parseCube(`# note\nTITLE "Warm"\nLUT_3D_SIZE 40\n${identity(40)}`, 'a.cube');
    expect([lut.name, lut.size]).toEqual(['Warm', 33]);
    expect(lut.data[3]).toBeCloseTo(1 / 32, 4);
  });
  it('reads 1D tables', () => {
    const lut = parseCube('LUT_1D_SIZE 2\n1 1 1\n0 0 0', 'invert.cube');
    expect(lut.name).toBe('invert');
    expect(lut.data[0]).toBeCloseTo(1);
    expect(lut.data.at(-1)).toBeCloseTo(0);
  });
  it('refuses incomplete ones', () => {
    for (const bad of ['', 'LUT_3D_SIZE 2\n0 0 0', 'LUT_3D_SIZE 2\n' + '0 0 x\n'.repeat(8), 'LUT_3D_SIZE 500']) {
      expect(() => parseCube(bad, 'bad.cube')).toThrow('not a complete');
    }
  });
});

describe('brush', () => {
  const stroke = { erase: false, size: 0.1, soft: 0.6, points: [[0.25, 0.5], [-0.1, 1.2]] as Array<[number, number]> };
  it('survives being written as text', () => {
    const strokes = [stroke, { ...stroke, erase: true, size: 0.02 }];
    expect(parseStrokes(formatStrokes(strokes))).toEqual(strokes);
  });
  it('ignores damage', () => {
    for (const bad of ['', 'x', 'p100/60:', 'p0/10:1,1', 'p100/60:1', 'p1/1:1,1,1', 'p'.repeat(300_000)]) expect(parseStrokes(bad)).toEqual([]);
    expect(parseStrokes(`junk;${formatStrokes([stroke])}`)).toHaveLength(1);
  });
  it('skips points the brush does not need', () => {
    const text = formatStrokes([{ ...stroke, points: [[0.5, 0.5]] }]);
    expect(extendStroke(text, 0.501, 0.5, 1.5)).toBe(text);
    expect(parseStrokes(extendStroke(text, 0.6, 0.5, 1.5))[0].points).toEqual([[0.5, 0.5], [0.6, 0.5]]);
  });
});

describe('masks follow the crop', () => {
  const photo = { w: 400, h: 300 };
  const doc = () => {
    const d = createDoc(null);
    d.layers = (['radial', 'linear', 'brush'] as const).map((type) => ({ ...newLayer('light', type), mask: createMask(type) }));
    d.layers[0].mask!.params = { ...d.layers[0].mask!.params, x: 0.6, y: 0.4, size: 0.2, stretch: 2 };
    d.layers[1].mask!.params.angle = 30;
    d.layers[2].mask!.params.strokes = formatStrokes([{ erase: false, size: 0.1, soft: 0.5, points: [[0.6, 0.4]] }]);
    return d;
  };
  it('keeps the same spot after cutting, and comes back', () => {
    const cut = withCrop(doc(), { ...noCrop(), x: 0.25, y: 0, w: 0.5, h: 1 }, photo);
    const p = cut.layers[0].mask!.params;
    expect(p.x).toBeCloseTo(0.7);
    expect(p.y).toBeCloseTo(0.4);
    expect(p.size).toBeCloseTo(0.3); // 60 px, now measured against a short side of 200.
    expect(parseStrokes(String(cut.layers[2].mask!.params.strokes))[0].points[0][0]).toBeCloseTo(0.7);
    const back = withCrop(cut, noCrop(), photo);
    expect(back.layers[0].mask!.params.size).toBeCloseTo(0.2);
    expect(back.layers[2].mask).toEqual(doc().layers[2].mask);
  });
  it('turns with the photo', () => {
    const turned = withCrop(doc(), { ...noCrop(), turns: 1 }, photo);
    const [circle, line] = turned.layers.map((l) => l.mask!.params);
    expect([circle.x, circle.y, circle.stretch, circle.size].map(Number)).toEqual([0.6, 0.6, 0.5, 0.4].map((v) => expect.closeTo(v)));
    expect(line.angle).toBeCloseTo(120);
  });
});

describe('zip', () => {
  it('matches the known checksum', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
  it('is accepted by another program, names included', async () => {
    const file = join(mkdtempSync(join(tmpdir(), 'zip-')), 'a.zip');
    const packed = await zip([{ name: 'k\u00e4\u00e4k-1.jpg', blob: new Blob(['one']) }, { name: 'b.jpg', blob: new Blob([new Uint8Array(5000)]) }]);
    writeFileSync(file, new Uint8Array(await packed.arrayBuffer()));
    const out = execFileSync('python3', ['-c', 'import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);print(z.testzip(),ascii(z.namelist()),z.read(z.namelist()[0]))', file]).toString().trim();
    expect(out).toBe("None ['k\\xe4\\xe4k-1.jpg', 'b.jpg'] b'one'");
  });
});

it('links and files leave the second photo out', async () => {
  const doc = createDoc('halo');
  doc.layers.push(newLayer('double', 'double'));
  doc.layers.at(-1)!.params.picture = 'pic-1234';
  expect(doc.layers.at(-1)!.blend).toBe('screen');
  const look = toLook(doc, 'x');
  expect(look.layers.at(-1)!.params.picture).toBe('pic-1234');
  expect(await lookToFile(look).text()).not.toContain('pic-1234');
  expect((await lookFromHash(await lookToHash(look)))!.layers.at(-1)!.params.picture).toBe('');
});

it('a look kept by an older version gains the new settings', () => {
  const doc = createDoc('instant');
  const frame = doc.layers.find((l) => l.effect === 'frame')!;
  delete (frame.params as Record<string, unknown>).style;
  expect(readLook({ app: 'imagecore', version: 1, ...toLook(doc, 'x') }).layers.find((l) => l.effect === 'frame')!.params.style).toBe(0);
});
