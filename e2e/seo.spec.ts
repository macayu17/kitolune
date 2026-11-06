import { expect, test } from '@playwright/test';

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
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:4183/tools/');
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
    if (/\.(wasm|onnx)(?:\?|$)|\/workers\/.*\.worker\.js/.test(request.url()))
      engines.push(request.url());
  });
  await page.goto('/pdf/merge/');
  await expect(page.locator('.theme-switch')).toBeEnabled();
  await page.waitForLoadState('networkidle');
  expect(engines).toEqual([]);
});
