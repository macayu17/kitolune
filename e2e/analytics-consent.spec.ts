import { expect, test, type Page } from '@playwright/test';

const consentKey = 'kitolune-analytics-consent';

async function watchClarity(page: Page) {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (/clarity\.ms|c\.bing\.com|\/_vercel\//.test(request.url())) requests.push(request.url());
  });
  await page.route(/clarity\.ms|\/_vercel\//, (route) =>
    route.fulfill({ contentType: 'text/javascript', body: '' }),
  );
  return requests;
}

const banner = (page: Page) =>
  page.getByRole('region', { name: 'Usage recording choice', exact: true });

test('Clarity loads only after Allow on an information page', async ({ page }) => {
  const requests = await watchClarity(page);
  await page.goto('/about/');
  await expect(banner(page)).toBeVisible();
  expect(requests).toEqual([]);
  await page.getByRole('button', { name: 'Allow', exact: true }).click();
  await expect(banner(page)).toHaveCount(0);
  await expect.poll(() => requests.length).toBeGreaterThan(0);
  expect(requests[0]).toContain('https://www.clarity.ms/tag/z9swdguhq8');
  await expect.poll(() => requests.some((url) => url.includes('/_vercel/insights/'))).toBe(true);
  await expect
    .poll(() => requests.some((url) => url.includes('/_vercel/speed-insights/')))
    .toBe(true);
});

test('No thanks keeps Clarity off and the choice is remembered', async ({ page }) => {
  const requests = await watchClarity(page);
  await page.goto('/how-it-works/');
  await page.getByRole('button', { name: 'No thanks', exact: true }).click();
  await page.reload();
  await expect(page.locator('h1')).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
  expect(requests).toEqual([]);
});

test('Allow never reaches tool pages or Home, and their CSP blocks Clarity', async ({ page }) => {
  const requests = await watchClarity(page);
  await page.goto('/about/');
  await page.getByRole('button', { name: 'Allow', exact: true }).click();
  await expect.poll(() => requests.length).toBeGreaterThan(0);
  requests.length = 0;
  for (const path of ['/', '/pdf/merge/', '/workflows/', '/privacy/', '/offline/', '/analytics/']) {
    const response = await page.goto(path);
    expect(response?.headers()['content-security-policy']).not.toContain('clarity');
    await expect(page.locator('h1').first()).toBeAttached();
    await expect(banner(page)).toHaveCount(0);
  }
  expect(requests).toEqual([]);
});

test('Allowed pages widen the CSP only for Clarity', async ({ page }) => {
  const response = await page.goto('/guides/merge-pdf-without-uploading/');
  const csp = response?.headers()['content-security-policy'] ?? '';
  expect(csp).toContain('https://*.clarity.ms');
  expect(csp).toContain("form-action 'none'");
  expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
});

test('The analytics page turns recording off', async ({ page }) => {
  await page.goto('/analytics/');
  await page.evaluate((key) => localStorage.setItem(key, 'granted'), consentKey);
  await page.reload();
  await page.getByRole('button', { name: 'Turn off usage recording', exact: true }).click();
  await expect(page.getByText('Usage recording is off in this browser.')).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), consentKey)).toBe('denied');
});
