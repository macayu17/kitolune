import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { watchNetwork, waitForOfflineCore } from './support';

async function openStudio(page: Page) {
  await page.goto('/images/screenshot-studio/');
  await expect(page.getByRole('button', { name: 'Add image', exact: true })).toBeEnabled();
}

async function fixture(page: Page, transparent = false) {
  return Buffer.from(
    await page.evaluate((transparent) => {
      const c = document.createElement('canvas');
      c.width = 100;
      c.height = 50;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#ff0000';
      if (!transparent) ctx.fillRect(0, 0, 50, 50);
      ctx.fillStyle = '#0000ff';
      ctx.fillRect(50, 0, 50, 50);
      return Array.from(
        Uint8Array.from(atob(c.toDataURL().split(',')[1]!), (x) => x.charCodeAt(0)),
      );
    }, transparent),
  );
}
async function toMin(page: Page, label: string) {
  const slider = page.getByRole('slider', { name: label, exact: true });
  await slider.focus();
  await slider.press('Home');
}
async function tab(page: Page, name: 'Design' | 'Background' | 'Layers') {
  await page.getByRole('tab', { name: new RegExp(`^${name}`) }).click();
}
async function prepared(page: Page) {
  await expect(page.getByRole('button', { name: 'Prepare export', exact: true })).toBeEnabled();
}
async function downloadBytes(page: Page) {
  await prepared(page);
  await page.getByRole('button', { name: 'Prepare export', exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download image', exact: true }).click(),
  ]);
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}
async function pixels(page: Page, bytes: Buffer) {
  return page.evaluate(
    async (data) => {
      const url = URL.createObjectURL(new Blob([new Uint8Array(data)]));
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(image, 0, 0);
        const at = (x: number, y: number) => Array.from(ctx.getImageData(x, y, 1, 1).data);
        return {
          width: image.width,
          height: image.height,
          left: at(50, 100),
          right: at(350, 100),
          corner: at(0, 0),
          top: at(200, 40),
          bottom: at(200, 160),
        };
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    [...bytes],
  );
}

test('Screenshot Studio preserves crop/rotation pixels, exports three formats and round-trips editable projects privately', async ({
  page,
  context,
  browserName,
}) => {
  const network = await watchNetwork(context);
  await openStudio(page);
  const file = {
    name: 'PRIVATE_SCREENSHOT.png',
    mimeType: 'image/png',
    buffer: await fixture(page),
  };
  await page.getByLabel('Choose screenshot', { exact: true }).setInputFiles(file);
  if (
    browserName === 'webkit' &&
    !(await page.evaluate(() => typeof OffscreenCanvas !== 'undefined'))
  ) {
    await expect(page.locator('.screenshot-studio [role=alert]')).toContainText(
      'worker canvas support',
    );
    expect(network.external).toEqual([]);
    return;
  }
  await prepared(page);
  await page.getByLabel('Canvas width', { exact: true }).fill('400');
  await page.getByLabel('Canvas height', { exact: true }).fill('200');
  await page.getByRole('button', { name: 'Image', exact: true }).click();
  await page.getByRole('button', { name: 'Default frame', exact: true }).click();
  await toMin(page, 'Padding');
  await toMin(page, 'Corner radius');
  await toMin(page, 'Shadow');
  await tab(page, 'Background');
  await page.getByRole('combobox', { name: 'Background', exact: true }).selectOption('transparent');
  await tab(page, 'Design');
  const first = await pixels(page, await downloadBytes(page));
  expect(first).toMatchObject({
    width: 400,
    height: 200,
    left: [255, 0, 0, 255],
    right: [0, 0, 255, 255],
  });
  await page.getByText('Crop original image', { exact: true }).click();
  await page.getByLabel('Crop right', { exact: true }).fill('50');
  const crop = await pixels(page, await downloadBytes(page));
  expect(crop.corner[3]).toBe(0); // square crop centered on the wide transparent canvas
  await page.getByRole('button', { name: 'Reset crop', exact: true }).click();
  await page.getByRole('button', { name: /Rotate image/ }).click();
  await expect(page.getByRole('button', { name: /Rotate image/ })).toContainText('90°');
  const rotated = await pixels(page, await downloadBytes(page));
  expect(rotated.top).toEqual([255, 0, 0, 255]);
  expect(rotated.bottom).toEqual([0, 0, 255, 255]);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByRole('button', { name: /Rotate image/ })).toContainText('0°');
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(page.getByRole('button', { name: /Rotate image/ })).toContainText('90°');
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await page.getByRole('button', { name: 'Add text at center', exact: true }).click();
  await page.getByLabel('Annotation text', { exact: true }).fill('PRIVATE_LABEL');
  await page.getByLabel('Position X (%)', { exact: true }).fill('10');
  const [projectDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save project', exact: true }).click(),
  ]);
  const projectStream = await projectDownload.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of projectStream) chunks.push(Buffer.from(chunk));
  const project = Buffer.concat(chunks);
  expect(JSON.parse(project.toString()).design.annotations[0].text).toBe('PRIVATE_LABEL');
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page
    .getByLabel('Open screenshot project', { exact: true })
    .setInputFiles({ name: 'saved.json', mimeType: 'application/json', buffer: project });
  await prepared(page);
  await expect(page.locator('.shot-layer-list')).toContainText('PRIVATE_LABEL');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: '.bench/screenshot-studio-desktop.png', fullPage: true });
  await page.getByRole('combobox', { name: 'Format', exact: true }).selectOption('image/png');
  await page.getByRole('combobox', { name: 'Resolution', exact: true }).selectOption('2');
  const doubled = await pixels(page, await downloadBytes(page));
  expect([doubled.width, doubled.height]).toEqual([800, 400]);
  await tab(page, 'Design');
  await page.getByLabel('Canvas width', { exact: true }).fill('4000');
  await page.getByLabel('Canvas height', { exact: true }).fill('4000');
  await prepared(page);
  await page.getByRole('button', { name: 'Prepare export', exact: true }).click();
  await expect(page.locator('.screenshot-studio [role=alert]')).toContainText('16 million pixels');
  await expect(page.getByRole('link', { name: 'Download image', exact: true })).toHaveCount(0);
  await page.getByLabel('Canvas width', { exact: true }).fill('400');
  await page.getByLabel('Canvas height', { exact: true }).fill('200');
  await page.getByRole('combobox', { name: 'Resolution', exact: true }).selectOption('1');
  await page.getByRole('combobox', { name: 'Format', exact: true }).selectOption('image/jpeg');
  expect((await downloadBytes(page)).subarray(0, 2)).toEqual(Buffer.from([255, 216]));
  await page.getByRole('combobox', { name: 'Format', exact: true }).selectOption('image/webp');
  expect((await downloadBytes(page)).subarray(8, 12).toString()).toBe('WEBP');
  await page
    .getByLabel('Choose screenshot', { exact: true })
    .setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('not an image') });
  await expect(page.locator('.screenshot-studio [role=alert]')).toContainText('valid PNG');
  await expect(page.locator('.shot-layer-list')).toContainText('PRIVATE_LABEL');
  const alphaProject = JSON.parse(project.toString());
  alphaProject.image = `data:image/png;base64,${(await fixture(page, true)).toString('base64')}`;
  alphaProject.design.turn = 0;
  alphaProject.design.annotations = [];
  await page.getByLabel('Open screenshot project', { exact: true }).setInputFiles({
    name: 'alpha.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(alphaProject)),
  });
  await prepared(page);
  await page.getByRole('combobox', { name: 'Format', exact: true }).selectOption('image/png');
  const alpha = await pixels(page, await downloadBytes(page));
  expect(alpha.left).toEqual([0, 0, 0, 0]);
  expect(alpha.right).toEqual([0, 0, 255, 255]);

  expect(network.external).toEqual([]);
  expect(network.requests.filter((r) => !['GET', 'HEAD'].includes(r.method))).toEqual([]);
  expect(
    network.requests.some((r) => /PRIVATE_SCREENSHOT|PRIVATE_LABEL/.test(JSON.stringify(r))),
  ).toBe(false);
});

test('Screenshot Studio cancels a pending export and keeps the editable original', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'The Windows WebKit harness has no worker canvas.');
  await openStudio(page);
  await page
    .getByLabel('Choose screenshot', { exact: true })
    .setInputFiles({ name: 'cancel.png', mimeType: 'image/png', buffer: await fixture(page) });
  await prepared(page);
  await page.evaluate(async () => {
    const manifest = await (await fetch('/offline-manifest.json')).json();
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const key of await cache.keys())
        if (/\/workers\/image\./.test(key.url)) await cache.delete(key);
    }
    return manifest.coreVersion;
  });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await context.route('**/workers/image.*.worker.js', async (route) => {
    await gate;
    await route.continue().catch(() => {});
  });
  await page.getByRole('button', { name: 'Prepare export', exact: true }).click();
  await page.getByRole('button', { name: 'Cancel operation', exact: true }).click();
  release();
  await expect(page.getByRole('status')).toContainText('cancelled');
  await expect(page.getByRole('link', { name: 'Download image', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Save project', exact: true })).toBeEnabled();
});

test('Screenshot Studio annotations, themes, mobile layout and clipboard refusal', async ({
  page,
  browserName,
}) => {
  await openStudio(page);
  const canvasSupported = await page.evaluate(() => typeof OffscreenCanvas !== 'undefined');
  if (canvasSupported) {
    await page
      .getByLabel('Choose screenshot', { exact: true })
      .setInputFiles({ name: 'fixture.png', mimeType: 'image/png', buffer: await fixture(page) });
    await prepared(page);
    await page.getByRole('button', { name: 'Arrow', exact: true }).click();
    await page
      .getByRole('button', { name: 'Place arrow on canvas', exact: true })
      .click({ position: { x: 100, y: 100 } });
    await expect(page.locator('.shot-layer-list')).toContainText('Arrow');
    await page.getByRole('button', { name: 'Number', exact: true }).click();
    await page.getByRole('button', { name: 'Add number at center', exact: true }).click();
    await expect(page.locator('.shot-layer-list button')).toHaveCount(2);
  }
  for (const theme of ['dark', 'light']) {
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    const results = await new AxeBuilder({ page }).include('.screenshot-studio').analyze();
    expect(results.violations).toEqual([]);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole('button', {
      name: canvasSupported ? 'Replace image' : 'Add image',
      exact: true,
    }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({
    path: `.bench/screenshot-studio-mobile-${browserName}.png`,
    fullPage: true,
  });
  if (canvasSupported && browserName === 'chromium') {
    await page.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: { write: () => Promise.reject(new Error('denied')) },
        configurable: true,
      }),
    );
    await prepared(page);
    await page.getByRole('button', { name: 'Copy PNG', exact: true }).click();
    await expect(page.locator('.screenshot-studio [role=alert]')).toContainText(
      'Download PNG instead.',
    );
  }
});

test('Screenshot Studio exports after a cold offline reload without saving the source', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Windows WebKit service-worker offline reload is not supported by this harness.',
  );
  await openStudio(page);
  const buffer = await fixture(page);
  await waitForOfflineCore(page);
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.getByRole('button', { name: 'Add image', exact: true })).toBeEnabled();
    await page
      .getByLabel('Choose screenshot', { exact: true })
      .setInputFiles({ name: 'offline.png', mimeType: 'image/png', buffer });
    await prepared(page);
    const bytes = await downloadBytes(page);
    expect(bytes.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    await page.reload();
    await expect(page.getByRole('button', { name: 'Save project', exact: true })).toBeDisabled();
    await expect(
      page.getByRole('img', { name: 'Screenshot composition preview', exact: true }),
    ).toHaveCount(0);
  } finally {
    await context.setOffline(false);
  }
});
