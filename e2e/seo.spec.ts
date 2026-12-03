import { expect, test } from '@playwright/test';

// Keep the engine request check independent of background offline prefetching.
test.use({ serviceWorkers: 'block' });

// With JavaScript disabled, start without the analytics preferences seeded via JavaScript.
const anonymousStorage = { cookies: [], origins: [] };

test('published signals remain coherent and missing deep links really return 404', async ({
  request,
}) => {
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).toContain('<urlset');
  const robots = await request.get('/robots.txt');
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain('Allow: /');
  for (const path of [
    '/nonexistent-seo-check/',
    '/pdf/nonexistent-seo-check/',
    '/business/gst-filing-prep/',
  ]) {
    const response = await request.get(path);
    expect(response.status()).toBe(404);
    expect(await response.text()).toContain('Page not found');
  }
  const missingSlash = await request.get('/pdf/merge', { maxRedirects: 0 });
  expect([301, 307, 308]).toContain(missingSlash.status());
  expect(missingSlash.headers().location).toMatch(/\/pdf\/merge\/$/);
});

test('the static directory exposes the formerly orphaned tools with JavaScript disabled', async ({
  baseURL,
  browser,
}) => {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
    storageState: anonymousStorage,
  });
  try {
    const page = await context.newPage();
    await page.goto('/tools/');
    await expect(page.getByRole('heading', { name: 'Find a tool', exact: true })).toBeVisible();
    for (const path of ['/images/image-compare/', '/text/text-compare/', '/pdf/merge/']) {
      const link = page.locator(`main a[href="${path}"]`);
      await expect(link).toBeVisible();
      await link.click();
      await expect(page.locator('main h1')).toBeVisible();
      await page.goBack();
    }
    expect(await page.locator('main a[href="/business/gst-filing-prep/"]').count()).toBe(0);
  } finally {
    await context.close();
  }
});

test('landing page navigation loads no PDF engine or model before an actual tool action', async ({
  page,
}) => {
  const engines: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (/\.(wasm|onnx)$|^\/(ocr|pdfium|workers)\//.test(pathname)) engines.push(pathname);
  });
  for (const route of ['/students/', '/pdf/merge/', '/pdf/scans-to-pdf/', '/pdf/ocr-pdf/']) {
    await page.goto(route);
    await expect(page.locator('.theme-switch')).toBeEnabled();
    await page.waitForLoadState('networkidle');
    expect(engines, `Engine requests while opening ${route}`).toEqual([]);
  }
});

test('tool instructions sit by the controls and open with the keyboard without JavaScript', async ({
  baseURL,
  browser,
}) => {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
    storageState: anonymousStorage,
    viewport: { width: 390, height: 844 },
  });
  try {
    const page = await context.newPage();
    for (const [route, firstStep] of [
      ['/pdf/merge/', 'Choose PDF files'],
      ['/images/exam-photo-resizer/', 'Choose a photo or signature'],
    ] as const) {
      await page.goto(route);
      const stylesheets = await page
        .locator('link[rel="stylesheet"][href^="/_next/static/"]')
        .evaluateAll((links) =>
          links.map((link) => ({
            href: link.getAttribute('href'),
            rules: (link as HTMLLinkElement).sheet?.cssRules.length ?? 0,
          })),
        );
      expect(stylesheets.length, `Stylesheets for ${route}`).toBeGreaterThan(0);
      for (const { href, rules } of stylesheets) expect(rules, href ?? route).toBeGreaterThan(0);
      const instructions = page.locator('.tool-instructions');
      await expect(instructions).toHaveCount(1);
      const first = instructions.getByRole('listitem').first();
      await expect(first).toBeHidden();
      const summary = instructions.locator('summary');
      await summary.focus();
      await page.keyboard.press('Enter');
      await expect(first).toContainText(firstStep);
      await expect(first).toBeVisible();
      expect(
        await page.evaluate(() => {
          const instructions = document.querySelector('.tool-instructions');
          const filePicker = document.querySelector('main input[type=file]');
          return !!(
            instructions &&
            filePicker &&
            instructions.compareDocumentPosition(filePicker) & Node.DOCUMENT_POSITION_FOLLOWING
          );
        }),
      ).toBe(true);
    }
  } finally {
    await context.close();
  }
});
