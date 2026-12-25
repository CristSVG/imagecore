import { expect, test, type Page } from '@playwright/test';

/** Renders stacks inside the page and returns how far apart the pictures are. */
async function setup(page: Page) {
  await page.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto('/blank');
  await page.evaluate(async () => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { Engine } = await load('/src/engine/engine.ts');
    const doc = await load('/src/document/document.ts');
    const masks = await load('/src/engine/masks.ts');
    const { scalePhoto, photoDrawer } = await load('/src/document/photo.ts');
    const { noCrop } = await load('/src/document/crop.ts');
    const lut = { ...await load('/src/effects/lut.ts'), ...await load('/src/effects/grade.ts'), ...await load('/src/effects/pictures.ts'), ...await load('/src/engine/brush.ts') };
    const photo = await createImageBitmap(await (await fetch('/sample.jpg')).blob());
    const second = scalePhoto(photo, 300, 300);
    lut.rememberPicture({ id: 'pic-1', name: 'x', canvas: second });
    const engine = new Engine(document.createElement('canvas'));
    engine.setSource(scalePhoto(photo, 600, 399));
    const pixels = (c: HTMLCanvasElement) => {
      const copy = document.createElement('canvas');
      copy.width = c.width; copy.height = c.height;
      const g = copy.getContext('2d')!;
      g.drawImage(c, 0, 0);
      return g.getImageData(0, 0, c.width, c.height).data;
    };
    const compare = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
      let sum = 0, worst = 0;
      for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); sum += d; worst = Math.max(worst, d); }
      return { mean: sum / a.length, worst };
    };
    const show = (layers: unknown[], view = {}) => { engine.render(layers, { intensity: 1, split: 0, ...view }); return pixels(engine.canvas); };
    const layer = (effect: string, params = {}, rest = {}) => {
      const l = doc.newLayer(effect, effect);
      return { ...l, ...rest, params: { ...l.params, ...params } };
    };
    const draw = photoDrawer(photo, noCrop(), photo.width, photo.height);
    const save = async (layers: unknown[], options: object, intensity = 1) => pixels(await engine.export(draw, photo.width, photo.height, layers, intensity, options));
    Object.assign(window, { t: { engine, ...doc, ...masks, ...lut, show, layer, compare, save } });
  });
}
declare const t: any;

test('color tools change nothing until they are used', async ({ page }) => {
  await setup(page);
  const worst = await page.evaluate(() => ['curves', 'wheels', 'hsl', 'lut'].map((e) => t.compare(t.show([]), t.show([t.layer(e)])).worst));
  for (const w of worst) expect(w).toBeLessThanOrEqual(2);
});

test('color tools do what they say', async ({ page }) => {
  await setup(page);
  const r = await page.evaluate(() => {
    const mean = (d: Uint8ClampedArray, c: number) => { let s = 0; for (let i = c; i < d.length; i += 4) s += d[i]; return s / (d.length / 4); };
    const rgb = (layers: unknown[]) => { const d = t.show(layers); return [0, 1, 2].map((c) => mean(d, c)); };
    const cube = t.parseCube('LUT_3D_SIZE 2\n1 1 1\n0 1 1\n1 0 1\n0 0 1\n1 1 0\n0 1 0\n1 0 0\n0 0 0', 'invert.cube');
    t.rememberLut(cube);
    return {
      plain: rgb([]), inverted: rgb([t.layer('curves', { all: '0,1 1,0' })]), lut: rgb([t.layer('lut', { table: cube.id })]),
      red: rgb([t.layer('wheels', { mids: '0,-1' })]), blue: rgb([t.layer('wheels', { mids: '-0.866,0.5' })]),
      grey: (() => { const d = t.show(['red', 'orange', 'yellow', 'green', 'aqua', 'blue', 'purple', 'magenta'].map((b) => b).reduce((l: any, b) => { l[0].params[`${b}Sat`] = -1; return l; }, [t.layer('hsl')])); let s = 0; for (let i = 0; i < d.length; i += 4) s += Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); return s / (d.length / 4); })(),
    };
  });
  for (const c of [0, 1, 2]) {
    expect(r.inverted[c]).toBeCloseTo(255 - r.plain[c], -0.5);
    expect(Math.abs(r.lut[c] - (255 - r.plain[c]))).toBeLessThan(2);
  }
  expect(r.red[0] - r.plain[0]).toBeGreaterThan(10);
  expect(r.red[2]).toBeLessThan(r.plain[2]);
  expect(r.blue[2] - r.plain[2]).toBeGreaterThan(10);
  expect(r.blue[0]).toBeLessThan(r.plain[0]);
  expect(r.grey).toBeLessThan(6);
});

test('a mask limits an effect, inverts exactly, and every blend mode draws', async ({ page }) => {
  await setup(page);
  const r = await page.evaluate(() => {
    const plain = t.show([]);
    const dark = { exposure: -3 };
    const at = (d: Uint8ClampedArray, x: number, y: number) => d[(y * 600 + x) * 4 + 1];
    const circle = { ...t.createMask('radial') };
    const inside = t.show([t.layer('light', dark, { mask: circle })]);
    const outside = t.show([t.layer('light', dark, { mask: { ...circle, invert: true } })]);
    const modes = ['normal', 'multiply', 'screen', 'overlay', 'softLight', 'lighten', 'darken', 'add', 'difference', 'color', 'brightness'];
    return {
      corner: [at(plain, 3, 3), at(inside, 3, 3), at(outside, 3, 3)],
      middle: [at(plain, 300, 200), at(inside, 300, 200), at(outside, 300, 200)],
      types: Object.keys(t.maskTypes).map((m) => t.compare(plain, t.show([t.layer('light', dark, { mask: t.createMask(m) })])).mean),
      modes: new Set(modes.map((blend) => t.compare(plain, t.show([t.layer('bloom', { amount: 1 }, { blend })])).mean.toFixed(3))).size,
      half: t.compare(t.show([t.layer('light', { exposure: 1 }, { blend: 'darken' })]), plain).worst,
    };
  });
  expect(Math.abs(r.corner[1] - r.corner[0])).toBeLessThanOrEqual(1);
  expect(Math.abs(r.middle[2] - r.middle[0])).toBeLessThanOrEqual(1);
  expect(r.corner[2]).toBeLessThan(r.corner[0] * 0.6);
  expect(r.middle[1]).toBeLessThan(r.middle[0] * 0.6);
  expect(r.types.slice(0, 3).every((m) => m > 1)).toBe(true);
  expect(r.modes).toBeGreaterThanOrEqual(10);
  expect(r.half).toBeLessThanOrEqual(2);
});

test('blending two cores: exact at both ends, and the text stays solid', async ({ page }) => {
  await setup(page);
  const r = await page.evaluate(() => {
    const doc = t.createDoc('camcorder');
    doc.mix = { look: 'opal', name: 'Opal', amount: 0.5, layers: t.createDoc('opal').layers };
    const layers = t.mixLayers(doc);
    const mixed = (amount: number) => t.show(doc.layers, { mix: { layers, amount } });
    const text = t.show(doc.layers.filter((l: any) => l.effect === 'stamp'));
    const plain = t.show([]);
    // Pixels that the text alone turns nearly white on this photo.
    const solid: number[] = [];
    for (let i = 1; i < text.length; i += 4) if (text[i] > 235 && plain[i] < 170) solid.push(i);
    const mean = (d: Uint8ClampedArray) => solid.reduce((s, i) => s + d[i], 0) / solid.length;
    return {
      none: t.compare(mixed(0), t.show(doc.layers)).worst, all: t.compare(mixed(1), t.show(layers)).worst,
      count: solid.length, text: [0, 0.5, 1].map((a) => mean(mixed(a))),
    };
  });
  expect(r.none).toBe(0);
  expect(r.all).toBeLessThanOrEqual(2);
  expect(r.count).toBeGreaterThan(50);
  expect(r.text[1]).toBeGreaterThan(Math.min(r.text[0], r.text[2]) - 3);
  expect(r.text[1]).toBeGreaterThan(190);
});

test('masks, blending and a second core export without seams and like the preview', async ({ page }) => {
  await setup(page);
  const r = await page.evaluate(async () => {
    const doc = t.createDoc('instant');
    doc.layers.splice(1, 0,
      t.layer('light', { exposure: -2 }, { mask: t.createMask('linear') }), t.layer('bloom', { amount: 0.8 }, { blend: 'screen', mask: { ...t.createMask('light') } }),
      { ...t.layer('split', {}, { mask: t.createMask('color') }), key: 'split-9' }, t.layer('curves', { red: '0,0.2 1,1' }));
    doc.mix = { look: 'camcorder', name: 'x', amount: 0.4, layers: t.createDoc('camcorder').layers };
    const mix = { layers: t.mixLayers(doc), amount: 0.4 };
    const whole = await t.save(doc.layers, { tile: 4096, mix }, 0.7), tiled = await t.save(doc.layers, { tile: 300, mix }, 0.7);
    return t.compare(whole, tiled);
  });
  expect(r.worst).toBeLessThanOrEqual(2);
  expect(r.mean).toBeLessThan(0.01);
});

test('a painted mask limits an effect, can be erased, and exports without seams', async ({ page }) => {
  await setup(page);
  const r = await page.evaluate(async () => {
    const plain = t.show([]);
    const at = (d: Uint8ClampedArray, x: number, y: number) => d[(y * 600 + x) * 4 + 1] / plain[(y * 600 + x) * 4 + 1];
    const mask = (strokes: object[]) => ({ type: 'brush', invert: false, params: { strokes: t.formatStrokes(strokes) } });
    const dark = (strokes: object[]) => t.layer('light', { exposure: -2 }, { mask: mask(strokes) });
    const line = { erase: false, size: 0.12, soft: 0.6, points: [[0.1, 0.5], [0.9, 0.5]] };
    const one = t.show([dark([line])]);
    const erased = t.show([dark([line, { ...line, erase: true, points: [[0.7, 0.5], [0.9, 0.5]] }])]);
    const layers = [dark([line])];
    return {
      on: [at(one, 300, 200), at(one, 480, 200)], off: at(one, 300, 30), erased: [at(erased, 300, 200), at(erased, 480, 200)],
      empty: t.compare(plain, t.show([dark([])])).worst,
      seams: t.compare(await t.save(layers, { tile: 4096 }), await t.save(layers, { tile: 300 })).worst,
    };
  });
  expect(Math.max(...r.on)).toBeLessThan(0.65);
  expect(r.off).toBeCloseTo(1, 1);
  expect(r.erased[0]).toBeLessThan(0.65);
  expect(r.erased[1]).toBeCloseTo(1, 1);
  expect(r.empty).toBeLessThanOrEqual(1);
  expect(r.seams).toBeLessThanOrEqual(2);
});

test('double exposure waits for its photo, brightens by default, and exports without seams', async ({ page }) => {
  await setup(page);
  const r = await page.evaluate(async () => {
    const plain = t.show([]);
    const layers = [t.layer('double', { picture: 'pic-1', scale: 0.7, angle: 20, x: 0.2 })];
    const seen = t.show(layers);
    let darker = 0;
    for (let i = 0; i < seen.length; i++) darker = Math.max(darker, plain[i] - seen[i]);
    return {
      missing: t.compare(plain, t.show([t.layer('double', { picture: 'pic-gone' })])).worst, darker, mean: t.compare(plain, seen).mean,
      seams: t.compare(await t.save(layers, { tile: 4096 }), await t.save(layers, { tile: 300 })).worst,
    };
  });
  expect(r.missing).toBe(0);
  expect(r.darker).toBeLessThanOrEqual(2);
  expect(r.mean).toBeGreaterThan(10);
  expect(r.seams).toBeLessThanOrEqual(2);
});

test('every frame style is different and exports without seams', async ({ page }) => {
  await setup(page);
  const r = await page.evaluate(async () => {
    const out = [];
    let last: Uint8ClampedArray | null = null;
    for (const style of [0, 1, 2, 3, 4]) {
      const layers = [t.layer('frame', { style, width: 0.12, color: '#804020' })];
      const whole = await t.save(layers, { tile: 4096 });
      out.push({ style, seams: t.compare(whole, await t.save(layers, { tile: 700 })).worst, change: last ? t.compare(whole, last).worst : 255 });
      last = whole;
    }
    return out;
  });
  // Compared whole, so a failure says which style it was.
  expect(r.filter(({ seams, change }) => seams > 2 || change <= 40)).toEqual([]);
});

test('an exported LUT gives the same colors as the effects it came from', async ({ page }) => {
  await setup(page);
  const r = await page.evaluate(() => {
    const layers = [t.layer('light', { contrast: 0.3, exposure: 0.3 }), t.layer('split'), t.layer('dyeFade'), t.layer('gradientMap'), t.layer('mixer', { redGreen: 0.4, greenRed: 0.2 }), t.layer('curves', { red: '0,0.1 0.5,0.6 1,1' })];
    const table = t.parseCube(t.cubeText('Test "x"', 33, t.engine.colorTable(layers, 33)), 'x.cube');
    t.rememberLut(table);
    return { name: table.name, ...t.compare(t.show(layers), t.show([t.layer('lut', { table: table.id })])) };
  });
  expect(r.name).toBe("Test 'x'");
  expect(r.mean).toBeLessThan(1);
  expect(r.worst).toBeLessThan(12);
});
