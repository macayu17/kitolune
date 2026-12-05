import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { watchNetwork } from './support';

async function ready(page: Page) {
  await expect(page.getByRole('button', { name: 'Prepare export', exact: true })).toBeEnabled();
}
async function exportBytes(page: Page) {
  await ready(page);
  await page.getByRole('button', { name: 'Prepare export', exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download image', exact: true }).click(),
  ]);
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}
const frameCards: Record<string, [string, string]> = {
  none: ['Image', 'Default'],
  glass: ['Image', 'Glass light'],
  polaroid: ['Image', 'Polaroid'],
  browser: ['Browser', 'Browser light'],
  'browser-dark': ['Browser', 'Browser dark'],
  desktop: ['Browser', 'Window light'],
  'desktop-dark': ['Browser', 'Window dark'],
  phone: ['Device', 'Phone'],
  laptop: ['Device', 'Laptop'],
};
async function frameCard(page: Page, frame: string) {
  const [group, name] = frameCards[frame]!;
  await page.getByRole('button', { name: group, exact: true }).click();
  return page.getByRole('button', { name: `${name} frame`, exact: true });
}
async function tab(page: Page, name: 'Design' | 'Background' | 'Layers') {
  await page.getByRole('tab', { name: new RegExp(`^${name}`) }).click();
}
async function slider(page: Page, name: string, key: string) {
  await page.getByRole('slider', { name, exact: true }).focus();
  await page.keyboard.press(key);
}

test('source analysis, built-in frames, finishing controls and saved projects affect real local exports', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Windows WebKit has no worker canvas; unsupported intake is tested in screenshot-studio.spec.ts.',
  );
  const network = await watchNetwork(context);
  await page.goto('/images/screenshot-studio/');
  await expect(page.getByRole('button', { name: 'Add image', exact: true })).toBeEnabled();
  const workspace = page.getByRole('region', { name: 'Workspace controls', exact: true });
  await workspace.focus();
  await expect(workspace).toBeFocused();
  const buffer = Buffer.from(
    await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 100;
      c.height = 50;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#ff0000';
      ctx.fillRect(0, 0, 50, 50);
      ctx.fillStyle = '#0000ff';
      ctx.fillRect(50, 0, 50, 50);
      return Array.from(
        Uint8Array.from(atob(c.toDataURL().split(',')[1]!), (c) => c.charCodeAt(0)),
      );
    }),
  );
  await page
    .getByLabel('Choose screenshot', { exact: true })
    .setInputFiles({ name: 'PRIVATE_CANVAS.png', mimeType: 'image/png', buffer });
  await ready(page);
  const insight = page.getByRole('region', { name: 'Canvas analysis' });
  await expect(insight).toContainText('100 × 50');
  await expect(insight.locator('[data-tooltip="#ff0000"]')).toHaveCount(1);
  await insight.getByRole('button', { name: 'Fit canvas to screenshot', exact: true }).click();
  await expect(insight).toContainText('Original detail retained');
  await insight.getByRole('button', { name: 'Match background', exact: true }).click();
  await tab(page, 'Background');
  await expect(page.getByRole('combobox', { name: 'Background', exact: true })).toHaveValue('mesh');
  await tab(page, 'Design');
  await page.getByLabel('Canvas width', { exact: true }).fill('960');
  await page.getByLabel('Canvas height', { exact: true }).fill('640');
  for (const [name, frame] of [
    ['Editorial', 'polaroid'],
    ['Product launch', 'browser-dark'],
    ['Soft glass', 'glass'],
    ['Night desk', 'laptop'],
    ['Pocket', 'phone'],
    ['Minimal', 'none'],
  ]) {
    await page.getByRole('button', { name: `Apply ${name} look`, exact: true }).click();
    await expect(await frameCard(page, frame!)).toHaveAttribute('aria-pressed', 'true');
    const bytes = await exportBytes(page);
    expect(bytes.readUInt32BE(16)).toBe(960);
    expect(bytes.readUInt32BE(20)).toBe(640);
  }
  for (const frame of ['browser', 'desktop', 'desktop-dark']) {
    await (await frameCard(page, frame)).click();
    const bytes = await exportBytes(page);
    expect(bytes.readUInt32BE(16)).toBe(960);
  }
  await page.getByRole('button', { name: 'Apply Soft glass look', exact: true }).click();
  await page.getByLabel('Frame caption', { exact: true }).fill('PRIVATE_FRAME');
  const grain = await exportBytes(page);
  await tab(page, 'Background');
  await page.getByRole('combobox', { name: 'Surface texture', exact: true }).selectOption('grid');
  const grid = await exportBytes(page);
  expect(grid.equals(grain)).toBe(false);
  await slider(page, 'Image horizontal position', 'End');
  await expect(insight).toContainText('outside the canvas');
  await page.getByRole('button', { name: 'Center & straighten', exact: true }).click();
  await expect(insight).toContainText('Composition fits the canvas');
  const [saved] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save project', exact: true }).click(),
  ]);
  const chunks: Buffer[] = [];
  for await (const chunk of await saved.createReadStream()) chunks.push(Buffer.from(chunk));
  const project = Buffer.concat(chunks);
  expect(JSON.parse(project.toString()).design).toMatchObject({
    frame: 'glass',
    texture: 'grid',
    frameTitle: 'PRIVATE_FRAME',
  });
  await page.getByRole('combobox', { name: 'Background', exact: true }).selectOption('transparent');
  await tab(page, 'Design');
  await (await frameCard(page, 'none')).click();
  await slider(page, 'Padding', 'Home');
  await slider(page, 'Shadow', 'Home');
  await slider(page, 'Corner radius', 'Home');
  await page.getByText('Image adjustments', { exact: true }).click();
  await slider(page, 'Image grayscale', 'End');
  const grayscale = await exportBytes(page);
  const pixel = await page.evaluate(
    async (bytes) => {
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)]));
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const c = document.createElement('canvas');
        c.width = image.width;
        c.height = image.height;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(image, 0, 0);
        return Array.from(ctx.getImageData(c.width / 4, c.height / 2, 1, 1).data);
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    [...grayscale],
  );
  expect(pixel[0]).toBe(pixel[1]);
  expect(pixel[1]).toBe(pixel[2]);
  expect(pixel[3]).toBe(255);
  await page
    .getByLabel('Open screenshot project', { exact: true })
    .setInputFiles({ name: 'enhanced.json', mimeType: 'application/json', buffer: project });
  await ready(page);
  await expect(await frameCard(page, 'glass')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Frame caption', { exact: true })).toHaveValue('PRIVATE_FRAME');
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: '.bench/studio-enhanced-desktop.png', fullPage: true });
  expect(network.external).toEqual([]);
  expect(network.requests.filter((r) => !['GET', 'HEAD'].includes(r.method))).toEqual([]);
  expect(network.requests.some((r) => /PRIVATE_CANVAS|PRIVATE_FRAME/.test(JSON.stringify(r)))).toBe(
    false,
  );
});

test('studio demo, finish panels and analysis are accessible in both themes and on mobile', async ({
  page,
  browserName,
}) => {
  await page.goto('/images/screenshot-studio/');
  await expect(page.getByRole('button', { name: 'Add image', exact: true })).toBeEnabled();
  const controls = page.getByRole('region', { name: 'Workspace controls', exact: true });
  await controls.focus();
  await expect(controls).toBeFocused();
  if (browserName !== 'webkit') {
    await page.getByRole('button', { name: 'Try a demo screenshot', exact: true }).click();
    await ready(page);
    await expect
      .poll(() =>
        page
          .locator('.shot-look-art img')
          .first()
          .evaluate((n) => (n as HTMLImageElement).naturalWidth || Infinity),
      )
      .toBeLessThanOrEqual(128);
    await page.getByRole('combobox', { name: 'Zoom', exact: true }).selectOption('1');
    await page.getByRole('region', { name: 'Screenshot canvas', exact: true }).focus();
    await expect(
      page.getByRole('region', { name: 'Screenshot canvas', exact: true }),
    ).toBeFocused();
  }
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => (document.documentElement.dataset.theme = value), theme);
    const results = await new AxeBuilder({ page })
      .include('.screenshot-studio')
      .include('.site-header')
      .analyze();
    expect(results.violations).toEqual([]);
  }
  await page.getByRole('combobox', { name: 'Zoom', exact: true }).selectOption('fit');
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({
    path: `.bench/studio-enhanced-mobile-${browserName}.png`,
    fullPage: true,
  });
});
