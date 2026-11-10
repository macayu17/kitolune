import { test, expect } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';

test('tools use a single compact title bar and preserve working navigation', async ({ page }) => {
  for (const route of [
    '/images/screenshot-studio/',
    '/pdf/merge/',
    '/pdf/split/',
    '/pdf/rotate/',
    '/images/image-compress/',
    '/developer/json-formatter/',
    '/ai/text-similarity/',
    '/pdf/studio/',
  ]) {
    await page.goto(route);
    const header = page.locator('.site-header');
    await expect(header.getByRole('link', { name: 'Kitolune home', exact: true })).toBeVisible();
    await expect(header.locator('h1')).toHaveCount(0);
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    expect((await header.boundingBox())!.height).toBeLessThanOrEqual(48);
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toHaveCount(0);
    await expect(header.locator('.header-utility')).toHaveCount(0);
    expect((await header.locator('.theme-switch').boundingBox())!.height).toBeLessThanOrEqual(36);
    expect(await page.locator('.tool-context-row').count()).toBeLessThanOrEqual(1);
    if (route === '/images/screenshot-studio/') {
      expect((await page.locator('.screenshot-studio').boundingBox())!.y).toBeLessThan(80);
      await page.screenshot({
        path: test.info().outputPath('studio-compact-desktop.png'),
        animations: 'disabled',
      });
    }
  }
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto('/images/screenshot-studio/');
  await expect(page.locator('.shot-toolbar h1')).toHaveText('Screenshot Studio');
  expect((await page.locator('.shot-toolbar').boundingBox())!.height).toBeLessThanOrEqual(116);
  expect((await page.locator('.site-header').boundingBox())!.height).toBeLessThanOrEqual(52);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({
    path: test.info().outputPath('studio-compact-mobile.png'),
    animations: 'disabled',
  });
  await page.getByRole('link', { name: 'Kitolune home', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  // Phones show search as a pill under the logo row; it opens the same dialog.
  await expect(page.locator('.dashboard-utilities .search-control')).toBeHidden();
  await page.getByRole('button', { name: 'Search tools', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Find a tool' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.search-pill')).toBeFocused();
  await page.screenshot({
    path: test.info().outputPath('home-search-mobile.png'),
    animations: 'disabled',
  });
});

test('every exported tool has bounded desktop and mobile chrome', async ({ page }) => {
  test.setTimeout(600000);
  const problems: { route: string; width: number; issue: string }[] = [];
  const measurements: { route: string; width: number; headerHeight: number; pageWidth: number }[] =
    [];
  const manifest = JSON.parse(
    await readFile(new URL('../apps/web/out/offline-manifest.json', import.meta.url), 'utf8'),
  ) as { coreAssets: { url: string; mime: string }[] };
  const routes = manifest.coreAssets
    .filter(
      (asset) =>
        asset.mime.startsWith('text/html') &&
        /^\/(?:ai|pdf|images|text|files|developer|data|design|utilities|business|security|media|social)\/[^/]+\/$|^\/workflows\/$/.test(
          asset.url,
        ),
    )
    .map((asset) => asset.url);
  expect(routes.length).toBeGreaterThan(150);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of routes) {
      const response = await page.goto(route, { waitUntil: 'domcontentloaded' });
      if (response?.status() !== 200)
        problems.push({ route: route, width, issue: `HTTP ${response?.status()}` });
      await page.getByRole('heading', { level: 1 }).first().waitFor();
      const measured = await page.evaluate(() => {
        const header = document.querySelector('.site-header');
        const headings = [...document.querySelectorAll('h1')];
        return {
          headerHeight: header?.getBoundingClientRect().height ?? 0,
          brandMentions: (document.title.match(/Kitolune/g) ?? []).length,
          pageWidth: document.documentElement.scrollWidth,
          headings: headings.length,
          headerHeadings: header?.querySelectorAll('h1').length ?? 0,
          utilities: header?.querySelectorAll('.header-utility').length ?? 0,
        };
      });
      measurements.push({
        route: route,
        width,
        headerHeight: measured.headerHeight,
        pageWidth: measured.pageWidth,
      });
      if (measured.headings !== 1 || measured.headerHeadings)
        problems.push({
          route: route,
          width,
          issue: 'Tool title must occur once in its workspace.',
        });
      if (measured.headerHeight > 52)
        problems.push({ route: route, width, issue: `Header ${measured.headerHeight}px` });
      if (measured.pageWidth > width)
        problems.push({ route: route, width, issue: `Page width ${measured.pageWidth}px` });
      if (measured.brandMentions !== 1)
        problems.push({ route, width, issue: 'Repeated or missing brand in browser title.' });
      if (measured.utilities)
        problems.push({ route: route, width, issue: 'Repeated utility links in header.' });
    }
  }
  const reportPath = test.info().outputPath('tool-chrome-measurements.json');
  await writeFile(reportPath, JSON.stringify(measurements, null, 2));
  await test
    .info()
    .attach('tool-chrome-measurements', { path: reportPath, contentType: 'application/json' });
  expect(problems).toEqual([]);
});

test('the phone top bar keeps the logo clear, with one theme button and a search pill', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  for (const route of ['/', '/pdf/merge/']) {
    await page.goto(route);
    const logo = (await page
      .getByRole('link', { name: 'Kitolune home', exact: true })
      .first()
      .boundingBox())!;
    const theme = page.locator('.theme-quick:visible');
    await expect(theme).toHaveCount(1);
    await expect(page.locator('.theme-switch:visible')).toHaveCount(0);
    for (const control of [theme, page.locator('.feedback-trigger:visible')]) {
      const box = (await control.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(logo.x + logo.width);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    const label = (await theme.getAttribute('aria-label'))!;
    const next = label.includes('dark') ? 'dark' : 'light';
    await theme.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', next);
    await expect(theme).toHaveAttribute(
      'aria-label',
      `Switch to ${next === 'dark' ? 'light' : 'dark'} theme`,
    );
    await page.locator('.search-pill').click();
    await expect(page.getByRole('dialog', { name: 'Find a tool' })).toBeVisible();
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
  }
});
