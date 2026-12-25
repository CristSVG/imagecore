import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const canvasBytes = (page: Page) => page.locator('main canvas').evaluate(async (c: HTMLCanvasElement) => {
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return c.toDataURL('image/jpeg', 0.8);
});

async function openSample(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try it on a cat' }).click();
  await expect(page.getByRole('button', { name: 'Halo', exact: true })).toHaveAttribute('aria-pressed', 'true');
}

test('open, choose a core, adjust, undo and compare', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openSample(page);
  const halo = await canvasBytes(page);
  await page.getByRole('button', { name: 'Camcorder', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Camcorder', exact: true })).toBeVisible();
  const tape = await canvasBytes(page);
  expect(tape).not.toBe(halo);

  const wear = page.getByRole('slider', { name: 'Tape wear' });
  await wear.focus();
  await wear.press('End');
  expect(await canvasBytes(page)).not.toBe(tape);
  await page.keyboard.press('Control+z');
  await expect(wear).toHaveValue('500');
  expect(await canvasBytes(page)).toBe(tape);

  await page.locator('h1').click();
  await page.keyboard.down('c');
  const original = await canvasBytes(page);
  expect(original).not.toBe(tape);
  await page.keyboard.up('c');
  expect(await canvasBytes(page)).toBe(tape);

  await page.getByText('All effects').click();
  await page.getByRole('checkbox', { name: 'Tracking on' }).uncheck();
  expect(await canvasBytes(page)).not.toBe(tape);
  expect(errors).toEqual([]);
});

test('edits survive a visit to another core', async ({ page }) => {
  await openSample(page);
  await page.getByRole('spinbutton', { name: 'Gold value' }).fill('80');
  await page.keyboard.press('Tab');
  await page.getByRole('button', { name: 'Digicam', exact: true }).click();
  await page.getByRole('button', { name: 'Halo', exact: true }).click();
  await expect(page.getByRole('spinbutton', { name: 'Gold value' })).toHaveValue('80');
});

test('exports a 12 megapixel photo at full size', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  const large = await page.evaluate(async () => {
    const image = await createImageBitmap(await (await fetch('/sample.jpg')).blob());
    const c = document.createElement('canvas');
    c.width = 4000; c.height = 3000;
    c.getContext('2d')!.drawImage(image, 0, 0, 4000, 3000);
    return c.toDataURL('image/jpeg', 0.7).split(',')[1];
  });
  await page.locator('input[type=file]').setInputFiles({ name: 'holiday.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(large, 'base64') });
  await page.getByRole('button', { name: 'Disposable', exact: true }).click();
  await page.getByRole('button', { name: 'Export' }).click();
  await expect(page.getByText('4000 by 3000 pixels')).toBeVisible();
  const waiting = page.waitForEvent('download');
  await page.getByRole('dialog').getByRole('button', { name: 'Export' }).click();
  const file = await waiting;
  expect(file.suggestedFilename()).toBe('holiday-disposable.jpg');
  const saved = readFileSync(await file.path()).toString('base64');
  const size = await page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${data}`)).blob());
    return [image.width, image.height];
  }, saved);
  expect(size).toEqual([4000, 3000]);
});

test('a file that is not a photo is explained', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(page.getByRole('status')).toContainText('"notes.txt" could not be opened');
});

test('crop applies, can be undone, and carries over to other cores', async ({ page }) => {
  await openSample(page);
  const size = () => page.locator('main canvas').evaluate((c: HTMLCanvasElement) => [c.width, c.height]);
  await expect.poll(size).toEqual([1200, 798]);
  await page.getByRole('button', { name: 'Crop', exact: true }).click();
  await page.getByRole('button', { name: 'Square' }).click();
  await page.getByRole('button', { name: 'Turn right' }).click();
  await page.getByRole('button', { name: 'Apply crop' }).click();
  await expect.poll(size).toEqual([798, 798]);
  await page.getByRole('button', { name: 'Digicam', exact: true }).click();
  await expect.poll(size).toEqual([798, 798]);
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(size).toEqual([1200, 798]);
});

test('the text switch and Surprise me with a lock', async ({ page }) => {
  await openSample(page);
  await page.getByRole('button', { name: 'Camcorder', exact: true }).click();
  const before = await canvasBytes(page);
  await page.getByRole('checkbox', { name: 'Text', exact: true }).uncheck();
  expect(await canvasBytes(page)).not.toBe(before);
  await page.getByRole('button', { name: 'Lock Tape wear' }).click();
  await page.getByRole('button', { name: 'Surprise me' }).click();
  await expect(page.getByRole('spinbutton', { name: 'Tape wear value' })).toHaveValue('50');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('spinbutton', { name: 'Static value' })).toHaveValue('50');
});
