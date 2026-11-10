import AxeBuilder from '@axe-core/playwright';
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

test.use({ storageState: { cookies: [], origins: [] } });

const notice = (page: Page) => page.getByRole('region', { name: 'Analytics notice', exact: true });

test('Analytics start by default on an information page with a one-time notice', async ({
  page,
}) => {
  const requests = await watchClarity(page);
  await page.goto('/about/');
  await expect(notice(page)).toBeVisible();
  await expect.poll(() => requests.length).toBeGreaterThan(0);
  expect(requests.some((url) => url.startsWith('https://www.clarity.ms/tag/z9swdguhq8'))).toBe(
    true,
  );
  await expect.poll(() => requests.some((url) => url.includes('/_vercel/insights/'))).toBe(true);
  await expect
    .poll(() => requests.some((url) => url.includes('/_vercel/speed-insights/')))
    .toBe(true);
  expect(
    (await new AxeBuilder({ page }).include('.analytics-consent').analyze()).violations,
  ).toEqual([]);
  // No consent signal is sent for people who never pressed Allow.
  expect(
    await page.evaluate(() =>
      JSON.stringify((window as unknown as { clarity: { q?: unknown[] } }).clarity.q ?? []),
    ),
  ).not.toContain('consentv2');
  await page.reload();
  await expect(page.locator('h1')).toBeVisible();
  await expect(notice(page)).toHaveCount(0);
});

test('The notice stays while hovered and fades after that', async ({ page }) => {
  await page.clock.install();
  await watchClarity(page);
  await page.goto('/changelog/');
  await expect(notice(page)).toBeVisible();
  await notice(page).hover();
  await page.clock.runFor(20000);
  await expect(notice(page)).toBeVisible();
  await page.mouse.move(0, 0);
  await page.clock.runFor(9000);
  await expect(notice(page)).toHaveCount(0);
});

test('Turn off stops analytics and the choice is remembered', async ({ page }) => {
  const requests = await watchClarity(page);
  await page.goto('/how-it-works/');
  await page.getByRole('button', { name: 'Turn off', exact: true }).click();
  await page.waitForLoadState('load');
  requests.length = 0;
  await page.reload();
  await expect(page.locator('h1')).toBeVisible();
  await expect(notice(page)).toHaveCount(0);
  expect(requests).toEqual([]);
});

test('Tool pages and Home only count visits, and Clarity never reaches them', async ({ page }) => {
  const requests = await watchClarity(page);
  for (const path of ['/', '/pdf/merge/', '/workflows/', '/privacy/', '/offline/', '/analytics/']) {
    const response = await page.goto(path);
    expect(response?.headers()['content-security-policy']).not.toContain('clarity');
    await expect(page.locator('h1').first()).toBeAttached();
  }
  expect(requests.filter((url) => !url.includes('/_vercel/insights/script.js'))).toEqual([]);
  expect(requests.some((url) => url.includes('/_vercel/insights/script.js'))).toBe(true);
  // The counter is told to drop the query and hash before anything is sent.
  const queued = () =>
    page.evaluate(() => {
      const vaq = (window as unknown as { vaq?: unknown[][] }).vaq ?? [];
      const hook = vaq.find((item) => item[0] === 'beforeSend')?.[1] as
        ((event: { url: string }) => { url: string }) | undefined;
      return hook?.({ url: 'https://kitolune.com/pdf/merge/?name=secret.pdf#page=2' }).url;
    });
  await expect.poll(queued).toBe('https://kitolune.com/pdf/merge/');
});

test('Turn off also stops visit counts on tool pages', async ({ page }) => {
  const requests = await watchClarity(page);
  await page.goto('/pdf/merge/');
  await page.getByRole('button', { name: 'Turn off', exact: true }).click();
  await page.waitForLoadState('load');
  requests.length = 0;
  await page.goto('/pdf/split/');
  await expect(page.locator('h1').first()).toBeVisible();
  expect(requests).toEqual([]);
});

test('Allowed pages widen the CSP only for Clarity', async ({ page }) => {
  const response = await page.goto('/guides/merge-pdf-without-uploading/');
  const csp = response?.headers()['content-security-policy'] ?? '';
  expect(csp).toContain('https://*.clarity.ms');
  expect(csp).toContain("form-action 'none'");
  expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
});

test('The analytics page turns analytics off and back on', async ({ page }) => {
  await page.goto('/analytics/');
  await page.getByRole('button', { name: 'Turn off analytics', exact: true }).click();
  await expect(page.getByText('Analytics are off in this browser.')).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), consentKey)).toBe('denied');
  await page.getByRole('button', { name: 'Turn analytics back on', exact: true }).click();
  await expect(page.getByText('Analytics are on in this browser.')).toBeVisible();
});
