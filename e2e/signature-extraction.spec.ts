import { expect, test, type Download } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { rasterCode } from '../tests/support/code-decoder';
import {
  installEgressTrap,
  ORIGIN,
  readTrap,
  waitForOfflineCore,
  watchNetwork,
  trackToolOutputUrls,
} from './support';

const require = createRequire(new URL('../apps/web/package.json', import.meta.url));
const sharp = require(
  require.resolve('sharp', { paths: [require.resolve('next/package.json')] }),
) as (bytes: Buffer) => {
  png(): { toBuffer(): Promise<Buffer> };
  jpeg(): { toBuffer(): Promise<Buffer> };
  webp(): { toBuffer(): Promise<Buffer> };
};
const artwork = (width = 320, height = 180) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="white"/><path d="M50 100 Q80 20 100 90 Q130 130 165 85" stroke="#142030" stroke-width="6" fill="none"/><circle cx="230" cy="90" r="30" stroke="#142030" stroke-width="6" fill="none"/></svg>`,
  );

test('signature accepts pasted images without reading clipboard text', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName === 'firefox', 'Firefox drops files from synthetic paste events.');
  const network = await watchNetwork(context);
  await installEgressTrap(context);
  await page.goto('/business/signature-extractor/');
  await expect(page.locator('input[type="file"]')).toBeEnabled();
  const png = await sharp(artwork()).png().toBuffer();
  await page.evaluate(
    (bytes) => {
      const clipboardData = new DataTransfer();
      clipboardData.items.add(
        new File([new Uint8Array(bytes)], 'private-paste-73192846.png', { type: 'image/png' }),
      );
      document.body.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }),
      );
    },
    [...png],
  );
  const link = page.getByRole('link', { name: 'Download PNG', exact: true });
  await expect(link).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  const output = await rasterCode(await readFile((await download.path())!), false);
  expect(output.info.width).toBeLessThan(320);
  expect([...output.data].some((v, i) => i % 4 === 3 && v === 0)).toBe(true);
  const before = await link.getAttribute('href');
  await page.evaluate(() => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', 'private-text-73192846');
    document.body.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }),
    );
  });
  await expect(link).toHaveAttribute('href', before!);
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toContain('73192846');
  expect(JSON.stringify(await readTrap(page))).not.toContain('73192846');
});

test('signature tools preserve ink, export alpha, refine controls and reopen offline', async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(240000);
  const network = await watchNetwork(context);
  await installEgressTrap(context);
  await trackToolOutputUrls(page);
  const png = await sharp(artwork()).png().toBuffer();
  await page.goto('/business/signature-extractor/');
  const input = page.locator('input[type="file"]');
  await expect(input).toBeEnabled();
  await input.setInputFiles({ name: 'private-73192846.png', mimeType: 'image/png', buffer: png });
  const link = page.getByRole('link', { name: 'Download PNG', exact: true });
  await expect(link).toBeVisible();
  await expect(page.getByAltText('Extracted signature preview')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { activeToolUrls: Set<string> }).activeToolUrls.size,
      ),
    )
    .toBe(2);
  const save = async () => {
    const event = page.waitForEvent('download');
    await link.click();
    return rasterCode(await readFile((await (await event).path())!), false);
  };
  let output = await save();
  expect(output.info.width).toBeLessThan(320);
  expect(output.info.height).toBeLessThan(180);
  expect([...output.data].some((value, index) => index % 4 === 3 && value === 0)).toBe(true);
  expect([...output.data].some((value, index) => index % 4 === 3 && value === 255)).toBe(true);
  await page.getByRole('button', { name: 'Show original', exact: true }).click();
  expect(
    await page
      .getByAltText('Original signature image')
      .evaluate((node) => (node as HTMLImageElement).naturalWidth),
  ).toBe(320);
  await page.getByRole('button', { name: 'Show result', exact: true }).click();
  await page.getByLabel('Crop empty margins', { exact: true }).uncheck();
  await page.getByLabel('Removal method', { exact: true }).selectOption('edges');
  await expect(link).toBeVisible();
  output = await save();
  expect(output.info.width).toBe(320);
  expect(output.info.height).toBe(180);
  expect(output.data[(90 * 320 + 230) * 4 + 3]).toBe(255);
  expect(output.data[3]).toBe(0);
  await page.getByLabel('Removal method', { exact: true }).selectOption('all');
  await expect(link).toBeVisible();
  output = await save();
  expect(output.data[(90 * 320 + 230) * 4 + 3]).toBe(0);
  await page.getByRole('button', { name: 'Pick from image', exact: true }).click();
  await page
    .getByRole('button', { name: 'Pick background from original image', exact: true })
    .focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByLabel('Detect background automatically', { exact: true }),
  ).not.toBeChecked();
  await expect(link).toBeVisible();
  await page.getByLabel('Recolor foreground', { exact: true }).check();
  await page.getByLabel('Replace with a background color', { exact: true }).check();
  await expect(link).toBeVisible();
  output = await save();
  expect([...output.data].every((value, index) => index % 4 !== 3 || value === 255)).toBe(true);
  await page.getByRole('button', { name: 'Reset adjustments', exact: true }).click();
  await expect(link).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { activeToolUrls: Set<string> }).activeToolUrls.size,
      ),
    )
    .toBe(2);
  for (const theme of ['dark', 'light']) {
    await page
      .locator(`.theme-switch label[data-tooltip="${theme === 'dark' ? 'Dark' : 'Light'} theme"]`)
      .click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect
      .poll(() =>
        page
          .getByLabel('Removal method', { exact: true })
          .evaluate((node) => getComputedStyle(node).backgroundColor),
      )
      .toBe(theme === 'dark' ? 'rgb(19, 21, 29)' : 'rgb(255, 255, 255)');
    expect(
      (await new AxeBuilder({ page }).include('.signature-studio').analyze()).violations,
    ).toEqual([]);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: testInfo.outputPath(`signature-${theme}.png`), fullPage: true });
  }
  let webp: Download | undefined;
  const capture = (download: Download) => {
    webp = download;
  };
  page.on('download', capture);
  await page.getByRole('button', { name: 'Download WebP', exact: true }).click();
  await expect
    .poll(async () =>
      webp
        ? 'download'
        : (await page.locator('.signature-studio').getByRole('alert').count())
          ? 'unsupported'
          : '',
    )
    .not.toBe('');
  page.off('download', capture);
  if (webp) {
    expect(webp.suggestedFilename()).toBe('kitolune-signature.webp');
    const rgba = await rasterCode(await readFile((await webp.path())!), false);
    expect(rgba.info.width).toBeLessThan(320);
  } else
    await expect(page.locator('.signature-studio').getByRole('alert')).toContainText('Use PNG');
  for (const kind of ['jpeg', 'webp'] as const) {
    await input.setInputFiles({
      name: `synthetic.${kind}`,
      mimeType: `image/${kind}`,
      buffer: await sharp(artwork())[kind]().toBuffer(),
    });
    await expect(link).toBeVisible();
  }
  for (const file of [
    { name: 'empty.png', mimeType: 'image/png', buffer: Buffer.alloc(0) },
    {
      name: 'fake.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg"><script>fetch("https://example.test/private-73192846")</script></svg>',
      ),
    },
    { name: 'oversize.png', mimeType: 'image/png', buffer: Buffer.alloc(8 * 1024 * 1024 + 1) },
    {
      name: 'too-many-pixels.png',
      mimeType: 'image/png',
      buffer: await sharp(artwork(2048, 2048)).png().toBuffer(),
    },
  ]) {
    await input.setInputFiles(file);
    await expect(page.locator('.signature-studio').getByRole('alert')).toBeVisible();
    await expect(link).toHaveCount(0);
  }
  await input.setInputFiles({
    name: 'offline-private-73192846.png',
    mimeType: 'image/png',
    buffer: png,
  });
  await expect(link).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(
    (await new AxeBuilder({ page }).include('.signature-studio').analyze()).violations,
  ).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('signature-mobile.png'), fullPage: true });
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toContain('73192846');
  expect(JSON.stringify(await readTrap(page))).not.toContain('73192846');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('73192846');
  await waitForOfflineCore(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('input[type="file"]')).toBeEnabled();
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: 'offline.png', mimeType: 'image/png', buffer: png });
  await expect(link).toBeVisible();
});

test('signature extraction processes the four-million-pixel limit', async ({ page }, testInfo) => {
  test.setTimeout(180000);
  await page.goto('/business/signature-extractor/');
  const input = page.locator('input[type="file"]');
  await expect(input).toBeEnabled();
  const png = await sharp(artwork(2000, 2000)).png().toBuffer();
  const started = performance.now();
  await input.setInputFiles({ name: 'synthetic-limit.png', mimeType: 'image/png', buffer: png });
  const link = page.getByRole('link', { name: 'Download PNG', exact: true });
  await expect(link).toBeVisible();
  const firstPreviewMs = Math.round(performance.now() - started);
  const edgeStart = performance.now();
  await page.getByLabel('Removal method', { exact: true }).selectOption('edges');
  await expect(link).toHaveCount(0);
  await expect(link).toBeVisible();
  const edgePreviewMs = Math.round(performance.now() - edgeStart);
  const download = page.waitForEvent('download');
  await link.click();
  const { data, info } = await rasterCode(await readFile((await (await download).path())!), false);
  expect(info.width).toBeLessThan(2000);
  expect(info.height).toBeLessThan(2000);
  expect(data[3]).toBe(0);
  const measurements = JSON.stringify(
    {
      browser: testInfo.project.name,
      sourcePixels: 4_000_000,
      sourceBytes: png.length,
      firstPreviewMs,
      edgePreviewMs,
      peakMemoryMeasured: false,
    },
    null,
    2,
  );
  const path = testInfo.outputPath('limit-measurements.json');
  await writeFile(path, measurements);
  await testInfo.attach('signature-limit-measurements', { path, contentType: 'application/json' });
});

test('signature worker loading can be cancelled and retried without losing the image', async ({
  browser,
}) => {
  const context = await browser.newContext({ baseURL: ORIGIN, serviceWorkers: 'block' });
  try {
    const page = await context.newPage();
    await context.route('**/workers/image.*.worker.js', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue().catch(() => {});
    });
    await page.goto('/business/signature-extractor/');
    await expect(page.locator('input[type="file"]')).toBeEnabled();
    await page.locator('input[type="file"]').setInputFiles({
      name: 'cancel.png',
      mimeType: 'image/png',
      buffer: await sharp(artwork()).png().toBuffer(),
    });
    await expect(
      page.getByRole('status').filter({ hasText: 'Refining in the local worker' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Cancelled' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Download PNG', exact: true })).toHaveCount(0);
    await expect(page.getByAltText('Original signature image')).toBeVisible();
    await page.getByRole('button', { name: 'Update preview', exact: true }).click();
    await expect(page.getByRole('link', { name: 'Download PNG', exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});

test('signature extraction refuses a truncated PNG without keeping a temporary URL', async ({
  page,
}) => {
  await trackToolOutputUrls(page);
  await page.goto('/business/signature-extractor/');
  const input = page.locator('input[type="file"]');
  await expect(input).toBeEnabled();
  const png = await sharp(artwork()).png().toBuffer();
  await input.setInputFiles({
    name: 'truncated.png',
    mimeType: 'image/png',
    buffer: png.subarray(0, 32),
  });
  await expect(page.locator('.signature-studio').getByRole('alert')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Download PNG', exact: true })).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { activeToolUrls: Set<string> }).activeToolUrls.size,
      ),
    )
    .toBe(0);
});
