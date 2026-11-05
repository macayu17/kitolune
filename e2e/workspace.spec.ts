import { expect, test } from '@playwright/test';
import { createTextPdf, pdfFile, readPdfText, waitForOfflineCore, watchNetwork } from './support';

test('image tiles load locally and the edge sidebar collapses without a duplicate navbar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await expect(page.locator('.site-header')).toHaveCount(0);
  await expect(page.locator('.dashboard-sidebar .search-control')).toHaveCount(0);
  await expect(page.locator('.dashboard-utilities .search-control')).toBeVisible();
  await expect(
    page.locator(
      '.dashboard-utilities a[href="/offline/"], .dashboard-utilities a[href="/privacy/"]',
    ),
  ).toHaveCount(0);
  const sidebar = page.getByRole('complementary', { name: 'Browse toolkit' });
  const categoryShapes = await sidebar
    .locator('[data-category] svg')
    .evaluateAll((icons) => icons.map((icon) => icon.innerHTML));
  expect(new Set(categoryShapes).size).toBe(categoryShapes.length);
  expect(categoryShapes.length).toBeGreaterThan(10);
  expect((await sidebar.boundingBox())!.x).toBe(0);
  await expect(page.locator('.quick-actions-grid img.tool-illustration')).toHaveCount(6);
  await expect
    .poll(() =>
      page
        .locator('.quick-actions-grid img.tool-illustration')
        .evaluateAll((images) =>
          images.every((image) => (image as HTMLImageElement).naturalWidth > 0),
        ),
    )
    .toBe(true);
  await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).click();
  await expect(sidebar).toHaveAttribute('data-collapsed', 'true');
  await expect.poll(async () => Math.round((await sidebar.boundingBox())!.width)).toBe(76);
  await page.reload();
  await expect(sidebar).toHaveAttribute('data-collapsed', 'true');
  await page.getByRole('button', { name: 'Expand sidebar', exact: true }).click();
  await page.keyboard.press('Control+k');
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await page.getByRole('button', { name: 'Close search', exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('link', { name: 'Kitolune home', exact: true })).toBeVisible();
  await expect(page.locator('.wordmark-full .brand-logo')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('favorites persist and can be removed with keyboard controls', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('group', { name: 'Tool categories' })
    .getByRole('button', { name: 'PDF tools', exact: true })
    .click();
  const pin = page.getByRole('button', { name: 'Pin Split PDF', exact: true });
  await pin.focus();
  await page.keyboard.press('Enter');
  await page.reload();
  await page.getByRole('button', { name: 'Favorites', exact: true }).click();
  await expect(page.locator('.catalog-grid a')).toHaveCount(1);
  await expect(page.locator('.catalog-grid a')).toHaveText(/Split PDF/);
  await page.getByRole('button', { name: 'Unpin Split PDF', exact: true }).click();
  await expect(page.locator('.catalog-grid a')).toHaveCount(0);
});

test('home sections follow the requested workflow and catalogue cards all have images', async ({
  page,
}) => {
  await page.goto('/');
  const order = await page
    .locator(
      '.home-start, .quick-actions-grid, .local-workspace-row, .curated-tools, .home-collections',
    )
    .evaluateAll((sections) => sections.map((section) => section.className));
  expect(order).toEqual([
    'home-start',
    'quick-actions-grid',
    'local-workspace-row',
    'curated-tools',
    'home-collections',
  ]);
  expect(await page.locator('.home-collections .catalogue-item').count()).toBeGreaterThanOrEqual(
    24,
  );
  await page
    .getByRole('group', { name: 'Tool categories' })
    .getByRole('button', { name: 'Image tools', exact: true })
    .click();
  const catalogue = page.getByRole('region', { name: 'Find your next tool' });
  await catalogue.getByRole('combobox', { name: 'Availability' }).selectOption('all');
  const cards = catalogue.locator('.catalogue-item');
  expect(await cards.count()).toBeGreaterThan(0);
  expect(await cards.locator('img.tool-illustration').count()).toBe(await cards.count());
  await expect(catalogue.getByRole('article').first().locator('img')).toHaveAttribute(
    'src',
    /\/illustrations\/.*\.webp$/,
  );
});

test('universal drop hands multiple PDFs to merge without a second picker', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  await page.goto('/');
  await expect(page.locator('input[type=file]')).toBeEnabled();
  await page
    .locator('input[type=file]')
    .setInputFiles([
      pdfFile('PRIVATE_WORKSPACE_FIRST.pdf', await createTextPdf(['PRIVATE_WORKSPACE_ONE'])),
      pdfFile('PRIVATE_WORKSPACE_SECOND.pdf', await createTextPdf(['PRIVATE_WORKSPACE_TWO'])),
    ]);
  await page.getByRole('button', { name: 'Merge PDF', exact: true }).click();
  await expect(page).toHaveURL(/\/pdf\/merge\/$/);
  await expect(page.getByRole('button', { name: 'Merge PDFs', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Merge PDFs', exact: true }).click();
  const link = page.getByRole('link', { name: 'Download merged PDF', exact: true });
  await expect(link).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  expect(await readPdfText(await download.path())).toEqual([
    'PRIVATE_WORKSPACE_ONE',
    'PRIVATE_WORKSPACE_TWO',
  ]);
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toContain('PRIVATE_WORKSPACE');
});

test('data file suggestions carry the input into a worker tool', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('input[type=file]')).toBeEnabled();
  await page.locator('input[type=file]').setInputFiles({
    name: 'sample.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"name":"PRIVATE_LOCAL_JSON"}'),
  });
  await page
    .locator('.intake-suggestions')
    .getByRole('button', { name: 'Format JSON', exact: true })
    .click();
  await expect(page.getByRole('textbox', { name: 'Input', exact: true })).toHaveValue(
    '{"name":"PRIVATE_LOCAL_JSON"}',
  );
  await page.getByRole('button', { name: 'Run tool', exact: true }).click();
  await expect(page.locator('.text-preview')).toHaveText(
    JSON.stringify({ name: 'PRIVATE_LOCAL_JSON' }, null, 2),
  );
});

test('files persist only after Save, restore, and can be forgotten', async ({
  page,
  context,
  browserName,
}) => {
  const network = await watchNetwork(context);
  const file = pdfFile('PRIVATE_SAVED_SESSION.pdf', await createTextPdf(['PRIVATE_SAVED_CONTENT']));
  await page.goto('/');
  await expect(page.locator('input[type=file]')).toBeEnabled();
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.locator('.intake-files')).toContainText(file.name);
  await page.reload();
  await expect(page.locator('.session-list')).toHaveCount(0);
  await expect(page.locator('input[type=file]')).toBeEnabled();
  await page.locator('input[type=file]').setInputFiles(file);
  await page.getByRole('button', { name: 'Save session on this device', exact: true }).click();
  await expect(page.locator('.home-drop-status')).toContainText('Session saved');
  // Windows Playwright WebKit has no usable service worker; reload/restore stays online there.
  if (browserName !== 'webkit') {
    await waitForOfflineCore(page);
    await context.setOffline(true);
  }
  await page.reload();
  await page.getByRole('button', { name: 'Recent & saved', exact: true }).click();
  await expect(page.locator('.session-restore')).toContainText('Saved on device');
  await page.locator('.session-restore').click();
  await expect(page.locator('.intake-files')).toContainText(file.name);
  await expect(
    page.locator('.intake-suggestions').getByRole('button', { name: 'Split PDF', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: `Forget session ${file.name}`, exact: true }).click();
  await expect(page.locator('.session-list')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.session-list')).toHaveCount(0);
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toContain('PRIVATE_SAVED');
});

test('a storage failure leaves the selected file usable and reports no successful save', async ({
  page,
}) => {
  await page.goto('/');
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = function () {
      throw new DOMException('Storage full', 'QuotaExceededError');
    };
  });
  await expect(page.locator('input[type=file]')).toBeEnabled();
  await page
    .locator('input[type=file]')
    .setInputFiles(pdfFile('sample.pdf', await createTextPdf(['still here'])));
  await page.getByRole('button', { name: 'Save session on this device', exact: true }).click();
  await expect(page.locator('.home-intake').getByRole('alert')).toContainText('Nothing was saved');
  await expect(page.locator('.intake-files')).toContainText('sample.pdf');
  await expect(
    page.locator('.intake-suggestions').getByRole('button', { name: 'Split PDF', exact: true }),
  ).toBeEnabled();
});

test('unknown and empty files get useful feedback without a false PDF action', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('input[type=file]')).toBeEnabled();
  await page.locator('input[type=file]').setInputFiles({
    name: 'fake.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('not a PDF'),
  });
  await expect(page.locator('.intake-files')).toContainText('Unknown');
  await expect(
    page.locator('.intake-suggestions').getByRole('button', { name: 'Split PDF', exact: true }),
  ).toHaveCount(0);
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'empty.txt', mimeType: 'text/plain', buffer: Buffer.alloc(0) });
  await expect(page.locator('.home-intake').getByRole('alert')).toContainText('empty file');
});

test('saving from a tool restores the original file and its tool entry on Home', async ({
  page,
}) => {
  await page.goto('/pdf/split/');
  await expect(page.locator('input[type=file]')).toBeEnabled();
  await page
    .locator('input[type=file]')
    .setInputFiles(
      pdfFile('PRIVATE_TOOL_SESSION.pdf', await createTextPdf(['PRIVATE_TOOL_SESSION_CONTENT'])),
    );
  await page.getByRole('button', { name: 'Save session on this device', exact: true }).click();
  await expect(page.getByText('Saved on this device.', { exact: true })).toBeVisible();
  await page.goto('/');
  await expect(page.locator('.session-restore')).toContainText('PRIVATE_TOOL_SESSION.pdf');
  await expect(
    page.locator('.recent-tool-chips').getByRole('link', { name: 'Split PDF', exact: true }),
  ).toHaveAttribute('href', '/pdf/split/');
});

test('saving a merge session keeps the full current file order after adding and removing files', async ({
  page,
}) => {
  await page.goto('/pdf/merge/');
  await page
    .locator('input[type=file]')
    .setInputFiles([
      pdfFile('session-first.pdf', await createTextPdf(['FIRST'])),
      pdfFile('session-second.pdf', await createTextPdf(['SECOND'])),
    ]);
  await expect(page.getByRole('button', { name: 'Merge PDFs', exact: true })).toBeEnabled();
  await page
    .locator('input[type=file]')
    .setInputFiles(pdfFile('session-third.pdf', await createTextPdf(['THIRD'])));
  await expect(page.locator('.merge-file-list > li')).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'Move file 3 up' })).toBeEnabled();
  await page.getByRole('button', { name: 'Move file 3 up' }).click();
  await page.getByRole('button', { name: 'Remove file 1', exact: true }).click();
  await page.getByRole('button', { name: 'Save session on this device', exact: true }).click();
  await expect(page.getByText('Saved on this device.', { exact: true })).toBeVisible();
  await page.goto('/');
  await page.locator('.session-restore').click();
  await page
    .locator('.intake-suggestions')
    .getByRole('button', { name: 'Merge PDF', exact: true })
    .click();
  await expect(page.locator('.merge-file-list .file-name')).toHaveText([
    'session-third.pdf',
    'session-second.pdf',
  ]);
});

test('theme controls live at the top right and reduced motion switches without a reveal', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const utilities = page.locator('.dashboard-utilities');
  await expect(utilities).toHaveCSS('position', 'fixed');
  const beforeScroll = (await utilities.boundingBox())!;
  expect(beforeScroll.x + beforeScroll.width).toBeGreaterThan(page.viewportSize()!.width - 32);
  await page.locator('.home-collections').scrollIntoViewIfNeeded();
  expect((await utilities.boundingBox())!.y).toBeCloseTo(beforeScroll.y, 0);
  const sidebar = page.getByRole('complementary', { name: 'Browse toolkit' });
  await expect(utilities.getByRole('link', { name: 'Offline setup', exact: true })).toBeVisible();
  await expect(utilities.getByRole('link', { name: 'Privacy', exact: true })).toBeVisible();
  await expect(sidebar.getByRole('group', { name: 'Theme' })).toHaveCount(0);
  await page.evaluate(() => {
    document.startViewTransition = () => {
      throw new Error('Reduced motion must not start a visual transition');
    };
  });
  await utilities.getByTitle('Dark theme', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#home-title')).toHaveCSS('color', 'rgb(231, 234, 241)');
  await utilities.getByTitle('Light theme', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('#home-title')).toHaveCSS('color', 'rgb(34, 39, 51)');
});

test('mode switching reveals the new theme and falls back when view transitions are unavailable', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.locator('.dashboard-utilities').getByTitle('Dark theme', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  if (await page.evaluate(() => typeof document.startViewTransition === 'function')) {
    expect(
      await page
        .locator('html')
        .evaluate((element) => element.style.getPropertyValue('--theme-reveal-radius')),
    ).toMatch(/px$/);
  }
  await page.evaluate(async () => {
    await Promise.all(
      document.getAnimations().map((animation) => animation.finished.catch(() => undefined)),
    );
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      value: undefined,
    });
  });
  await page.locator('.dashboard-utilities').getByTitle('Light theme', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});
