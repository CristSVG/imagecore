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
    const opening = indexedDB.open('imagecore', 1);
    opening.onsuccess = () => {
      const all = opening.result.transaction('looks').objectStore('looks').getAll();
      all.onsuccess = () => done(all.result.length);
    };
  }));
  expect(kept).toBe(0);
});

test('a shared link brings the same picture to a new visitor', async ({ page, browser }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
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
  const link = await page.evaluate(() => navigator.clipboard.readText());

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
