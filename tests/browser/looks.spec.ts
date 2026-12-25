import { expect, test, type Page } from '@playwright/test';

const canvasBytes = (page: Page) => page.locator('main canvas').evaluate(async (c: HTMLCanvasElement) => {
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return c.toDataURL('image/jpeg', 0.8);
});
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function openSample(page: Page) {
  await button(page, 'Try it on a cat').click();
  await expect(button(page, 'Undo')).toBeVisible();
}
const names = (page: Page) => page.locator('li .name[aria-expanded]').allInnerTexts();

test('build a look from single effects, reorder it by key and by dragging', async ({ page }) => {
  await page.goto('/');
  await openSample(page);
  await button(page, 'Original').click();
  const plain = await canvasBytes(page);
  const add = page.getByLabel('Add an effect');
  await add.selectOption('bloom');
  await add.selectOption('vignette');
  await add.selectOption('stamp');
  await add.selectOption('grain');
  expect(await names(page)).toEqual(['Bloom', 'Vignette', 'Grain', 'Date stamp']);
  expect(await canvasBytes(page)).not.toBe(plain);

  await page.getByRole('button', { name: /^Move Grain/ }).press('ArrowUp');
  expect(await names(page)).toEqual(['Bloom', 'Grain', 'Vignette', 'Date stamp']);
  await expect(page.getByRole('button', { name: /^Move Grain/ })).toBeFocused();

  for (const name of await names(page)) await button(page, name).click(); // Close them all.
  const from = (await page.getByRole('button', { name: /^Move Bloom/ }).boundingBox())!;
  const to = (await page.getByRole('button', { name: /^Move Vignette/ }).boundingBox())!;
  await page.mouse.move(from.x + 10, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(from.x + 10, to.y + to.height, { steps: 4 });
  await page.mouse.up();
  expect(await names(page)).toEqual(['Grain', 'Vignette', 'Bloom', 'Date stamp']);

  await button(page, 'Vignette').click();
  await button(page, 'Duplicate Vignette').click();
  expect(await names(page)).toEqual(['Grain', 'Vignette', 'Vignette', 'Bloom', 'Date stamp']);
  await button(page, 'Remove Vignette').first().click();
  await button(page, 'Undo').click();
  expect(await names(page)).toHaveLength(5);
});

test('a circle mask is placed on the photo, and a curve is bent', async ({ page }) => {
  await page.goto('/');
  await openSample(page);
  await button(page, 'Original').click();
  await page.getByLabel('Add an effect').selectOption('curves');
  const before = await canvasBytes(page);
  const box = (await page.locator('.curve').boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.2);
  await expect(page.locator('.curve .point')).toHaveCount(3);
  const bent = await canvasBytes(page);
  expect(bent).not.toBe(before);

  await page.getByLabel('Applies to').selectOption('radial');
  const photo = (await page.locator('main canvas').boundingBox())!;
  await page.mouse.click(photo.x + photo.width * 0.25, photo.y + photo.height * 0.75);
  await expect(page.getByRole('spinbutton', { name: 'Across value' })).toHaveValue('25');
  await expect(page.getByRole('spinbutton', { name: 'Down value' })).toHaveValue('75');
  await page.getByRole('checkbox', { name: 'Show area' }).uncheck();
  const masked = await canvasBytes(page);
  expect(masked).not.toBe(bent);
  expect(masked).not.toBe(before);

  await page.getByRole('button', { name: /point 2 of 3/ }).press('Delete');
  await expect(page.locator('.curve .point')).toHaveCount(2);
});

test('a saved look survives a reload', async ({ page }) => {
  await page.goto('/');
  await openSample(page);
  await button(page, 'Camcorder').click();
  await page.getByLabel('Blend with').selectOption({ label: 'Opal' });
  await expect(page.getByRole('slider', { name: 'Amount of Opal' })).toBeVisible();
  const picture = await canvasBytes(page);
  await button(page, 'Save or share').click();
  await page.getByLabel('Name').fill('Summer tape');
  await button(page, 'Save look').click();
  await expect(button(page, 'Summer tape')).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await openSample(page);
  await button(page, 'Summer tape').click();
  expect(await canvasBytes(page)).toBe(picture);
});

test('a saved look can be changed and deleted', async ({ page }) => {
  await page.goto('/');
  await openSample(page);
  await button(page, 'Save or share').click();
  await page.getByLabel('Name').fill('Summer tape');
  await button(page, 'Save look').click();
  // It blocks the page behind it until the look is stored.
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.getByRole('spinbutton', { name: 'Intensity value' }).fill('40');
  await page.keyboard.press('Tab');
  await button(page, 'Save or share').click();
  await button(page, 'Save changes').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await button(page, 'Halo').click();
  await button(page, 'Summer tape').click();
  await button(page, 'Reset all').click();
  await expect(page.getByRole('spinbutton', { name: 'Intensity value' })).toHaveValue('40');

  await button(page, 'Save or share').click();
  await button(page, 'Delete').click();
  await button(page, 'Delete for good?').click();
  await expect(button(page, 'Summer tape')).toHaveCount(0);
  const kept = await page.evaluate(() => new Promise((done) => {
    const opening = indexedDB.open('imagecore');
    opening.onsuccess = () => {
      const all = opening.result.transaction('looks').objectStore('looks').getAll();
      all.onsuccess = () => done(all.result.length);
    };
  }));
  expect(kept).toBe(0);
});

test('a shared link brings the same picture to a new visitor', async ({ page, browser, browserName }) => {
  if (browserName === 'chromium') await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await openSample(page);
  await button(page, 'Aero').click();
  await page.getByRole('spinbutton', { name: 'Bubbles value' }).fill('90');
  await page.keyboard.press('Tab');
  const picture = await canvasBytes(page);
  await button(page, 'Save or share').click();
  await page.getByLabel('Name').fill('Big bubbles');
  await button(page, 'Copy link').click();
  await expect(page.getByText('Link copied.')).toBeVisible();
  await button(page, 'Close').click();
  // Pasted for real: only Chromium lets a test read the clipboard directly.
  await page.evaluate(() => document.body.appendChild(document.createElement('textarea')).focus());
  await page.keyboard.press('ControlOrMeta+V');
  await expect(page.locator('textarea')).toHaveValue(/#look=/);
  const link = await page.locator('textarea').inputValue();

  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(link);
  await expect(visitor.getByText('"Big bubbles" is ready. Open a photo to see it.')).toBeVisible();
  expect(visitor.url()).not.toContain('#');
  await openSample(visitor);
  await expect(visitor.getByRole('spinbutton', { name: 'Bubbles value' })).toHaveValue('90');
  expect(await canvasBytes(visitor)).toBe(picture);
  await visitor.goto('/#look=broken');
  await expect(visitor.getByText('That link is incomplete.')).toBeVisible();
  await visitor.context().close();
});

test('look files and LUT files open', async ({ page }) => {
  await page.goto('/');
  await openSample(page);
  await button(page, 'Original').click();
  await page.getByLabel('Add an effect').selectOption('lut');
  const plain = await canvasBytes(page);
  const invert = 'LUT_3D_SIZE 2\n1 1 1\n0 1 1\n1 0 1\n0 0 1\n1 1 0\n0 1 0\n1 0 0\n0 0 0';
  await page.getByLabel('Load a .cube file').last().setInputFiles({ name: 'Negative.cube', mimeType: 'text/plain', buffer: Buffer.from(invert) });
  await expect(page.getByLabel('Color table')).toHaveValue(/^lut-2-/);
  const negative = await canvasBytes(page);
  expect(negative).not.toBe(plain);
  await button(page, 'Save or share').click();
  const saving = page.waitForEvent('download');
  await button(page, 'Save as file').click();
  const path = await (await saving).path();
  await button(page, 'Close').click();

  const other = await page.context().browser()!.newPage();
  await other.goto('/');
  await openSample(other);
  await button(other, 'Save or share').click();
  await other.getByLabel('Open a look file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: (await import('node:fs')).readFileSync(path) });
  await expect(other.getByText('is on your photo')).toBeVisible();
  expect(await canvasBytes(other)).toBe(negative);
  await other.close();
});

test('the last photo and its edits can be reopened, or forgotten', async ({ page }) => {
  await page.goto('/');
  await openSample(page);
  await button(page, 'Aero').click();
  await page.getByRole('spinbutton', { name: 'Gloss value' }).fill('85');
  await page.keyboard.press('Tab');
  const picture = await canvasBytes(page);
  await page.waitForTimeout(900);
  await page.reload();
  await button(page, 'Continue last photo').click();
  await expect(page.getByRole('spinbutton', { name: 'Gloss value' })).toHaveValue('85');
  expect(await canvasBytes(page)).toBe(picture);
  await page.waitForTimeout(600);
  await page.reload();
  await button(page, 'Forget it').click();
  await expect(button(page, 'Continue last photo')).toHaveCount(0);
  await page.reload();
  await expect(button(page, 'Try it on a cat')).toBeVisible();
  await page.waitForTimeout(300);
  await expect(button(page, 'Continue last photo')).toHaveCount(0);
});

test('paint a mask, undo it, and pick a frame', async ({ page }) => {
  await page.goto('/');
  await openSample(page);
  await button(page, 'Original').click();
  await page.getByLabel('Add an effect').selectOption('vignette');
  await page.getByLabel('Applies to').selectOption('brush');
  await expect(button(page, 'Clear painting')).toBeDisabled();
  const box = (await page.locator('main canvas').boundingBox())!;
  const before = await canvasBytes(page);
  await page.mouse.move(box.x + 60, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 160, { steps: 6 });
  await page.mouse.up();
  await expect(button(page, 'Clear painting')).toBeEnabled();
  expect(await canvasBytes(page)).not.toBe(before);
  await button(page, 'Undo').click();
  await expect(button(page, 'Clear painting')).toBeDisabled();
  expect(await canvasBytes(page)).toBe(before);

  const size = () => page.locator('main canvas').evaluate((c: HTMLCanvasElement) => c.width);
  const bare = await size();
  await page.getByLabel('Frame', { exact: true }).selectOption({ label: 'Film strip' });
  await expect.poll(size).toBeGreaterThan(bare);
  await page.getByLabel('Frame', { exact: true }).selectOption({ label: 'None' });
  await expect.poll(size).toBe(bare);
});

test('one look on many photos comes back as a ZIP, naming the ones that failed', async ({ page }) => {
  await page.goto('/');
  await openSample(page);
  await button(page, 'Export').click();
  const photo = await page.request.get('/sample.jpg').then((r) => r.body());
  await page.getByLabel('Photos to give this look').setInputFiles([
    { name: 'a.jpg', mimeType: 'image/jpeg', buffer: photo }, { name: 'a.png', mimeType: 'image/jpeg', buffer: photo },
    { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('no') },
  ]);
  await page.getByLabel('Size').selectOption('1080');
  const saving = page.waitForEvent('download');
  await button(page, 'Export 3').click();
  const file = await saving;
  expect(file.suggestedFilename()).toBe('imagecore-halo.zip');
  const text = (await import('node:fs')).readFileSync(await file.path()).toString('latin1');
  expect(text).toContain('a-halo.jpg');
  expect(text).toContain('a-halo-2.jpg');
  await expect(page.getByText('could not be opened or exported: broken.jpg.')).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  for (const core of ['Camcorder', 'Coquette']) {
    test(`${core} fits, and every core gets its preview`, async ({ page }, info) => {
      await page.goto('/');
      const from = Date.now();
      await openSample(page);
      await button(page, core).tap();
      const waiting = () => page.locator('nav .window canvas').evaluateAll((all) => all.filter((c) => (c as HTMLCanvasElement).width === 300).length);
      await expect.poll(waiting, { timeout: 60_000 }).toBe(0);
      const took = Date.now() - from;
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      const gpu = await page.evaluate(() => {
        const gl = document.createElement('canvas').getContext('webgl2')!;
        return `${gl.getParameter(gl.RENDERER)}, float ${!!gl.getExtension('EXT_color_buffer_float')}, half ${!!gl.getExtension('EXT_color_buffer_half_float')}`;
      });
      console.log(`${info.title}: ${took} ms on ${gpu}`);
      await page.screenshot({ path: info.outputPath(`${core}.png`) });
    });
  }
});

test('a photo is only called forgotten once it is, even when storage is slow', async ({ page }) => {
  await page.goto('/');
  await openSample(page);
  await expect.poll(() => page.evaluate(() => new Promise<number>((done) => {
    indexedDB.open('imagecore').onsuccess = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      db.transaction('session').objectStore('session').count().onsuccess = (c) => { db.close(); done((c.target as IDBRequest<number>).result); };
    };
  }))).toBe(2);
  await page.reload();
  await expect(button(page, 'Forget it')).toBeVisible();
  // Keeps the storage busy for a while, so the deletion has to wait its turn.
  await page.evaluate(() => new Promise<void>((started) => {
    indexedDB.open('imagecore').onsuccess = (e) => {
      const store = (e.target as IDBOpenDBRequest).result.transaction('session', 'readwrite').objectStore('session');
      const until = performance.now() + 1500;
      const spin = () => { store.count().onsuccess = () => performance.now() < until && spin(); };
      spin();
      started();
    };
  }));
  await button(page, 'Forget it').click();
  await expect(button(page, 'Forget it')).toHaveCount(0);
  await page.reload();
  await expect(button(page, 'Try it on a cat')).toBeVisible();
  await page.waitForTimeout(300);
  await expect(button(page, 'Forget it')).toHaveCount(0);
});
