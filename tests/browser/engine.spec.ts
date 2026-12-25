import { expect, test, type Page } from '@playwright/test';

const coreIds = ['halo', 'disposable', 'camcorder', 'digicam'];

/** Runs inside the page: the dev server lets a test import the engine without shipping a hook. */
async function setup(page: Page) {
  await page.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto('/blank');
}

const render = (page: Page, core: string, mode: 'tiles' | 'small') =>
  page.evaluate(async ({ core, mode }) => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { Engine } = await load('/src/engine/engine.ts');
    const { createDoc } = await load('/src/document/document.ts');
    const { scalePhoto } = await load('/src/document/photo.ts');
    const photo = await createImageBitmap(await (await fetch('/sample.jpg')).blob());
    const engine = new Engine(document.createElement('canvas'));
    engine.setSource(scalePhoto(photo, 600, 399));
    const layers = createDoc(core).layers;
    const pixels = (c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    const compare = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
      let sum = 0, worst = 0;
      for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); sum += d; worst = Math.max(worst, d); }
      return { mean: sum / a.length, worst };
    };
    if (mode === 'tiles') {
      const whole = await engine.export(photo, photo.width, photo.height, layers, 1, { tile: 4096 });
      const tiled = await engine.export(photo, photo.width, photo.height, layers, 1, { tile: 300 });
      return compare(pixels(whole), pixels(tiled));
    }
    // An export at preview size must equal the preview. A larger one, shrunk, must stay close to it.
    engine.render(layers, { intensity: 1, split: 0 });
    const preview = scalePhoto(engine.canvas, 150, 100);
    const big = await engine.export(photo, photo.width, photo.height, layers, 1);
    return compare(pixels(preview), pixels(scalePhoto(big, 150, 100)));
  }, { core, mode });

for (const core of coreIds) {
  test(`${core}: a tiled export has no seams`, async ({ page }) => {
    await setup(page);
    const { mean, worst } = await render(page, core, 'tiles');
    expect(worst).toBeLessThanOrEqual(2);
    expect(mean).toBeLessThan(0.01);
  });

  test(`${core}: the full-size export looks like the preview`, async ({ page }) => {
    await setup(page);
    const { mean } = await render(page, core, 'small');
    expect(mean).toBeLessThan(1.5);
  });
}

test('dragging a setting gives the same picture as rendering from scratch', async ({ page }) => {
  await setup(page);
  const same = await page.evaluate(async () => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { Engine } = await load('/src/engine/engine.ts');
    const { createDoc } = await load('/src/document/document.ts');
    const { scalePhoto } = await load('/src/document/photo.ts');
    const photo = scalePhoto(await createImageBitmap(await (await fetch('/sample.jpg')).blob()), 300, 200);
    const view = { intensity: 1, split: 0 };
    const read = (e: any) => {
      const c = scalePhoto(e.canvas, 300, 200);
      return c.getContext('2d').getImageData(0, 0, 300, 200).data.join();
    };
    const engine = new Engine(document.createElement('canvas'));
    engine.setSource(photo);
    // Edit layers in an awkward order: later, earlier, off, on, and a shorter stack.
    const doc = createDoc('disposable');
    const steps = [
      () => (doc.layers[8].params.amount = 0.9), () => (doc.layers[8].params.amount = 0.2),
      () => (doc.layers[2].params.saturation = 0.6), () => (doc.layers[9].on = false),
      () => (doc.layers[4].opacity = 0.3), () => (doc.layers[9].on = true), () => (doc.layers.length = 6),
      () => (doc.layers[5].params.amount = 0.1), () => (doc.layers.length = 0),
    ];
    return steps.map((step) => {
      step();
      engine.render(doc.layers, view);
      const fresh = new Engine(document.createElement('canvas'));
      fresh.setSource(photo);
      fresh.render(doc.layers, view);
      const ok = read(engine) === read(fresh);
      fresh.gl.getExtension('WEBGL_lose_context').loseContext();
      return ok;
    });
  });
  expect(same).toEqual(same.map(() => true));
});
