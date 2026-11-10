import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { watchNetwork } from './support';

const PAGES = [
  { path: '/pdf/split/', heading: 'Split PDF' },
  { path: '/pdf/rotate/', heading: 'Rotate PDF' },
  { path: '/pdf/extract/', heading: 'Extract PDF pages' },
  { path: '/pdf/delete-pages/', heading: 'Delete PDF pages' },
  { path: '/pdf/reorder/', heading: 'Reorder PDF pages' },
  { path: '/pdf/reverse-pdf-pages/', heading: 'Reverse PDF pages' },
  { path: '/pdf/duplicate-pdf-pages/', heading: 'Duplicate PDF pages' },
  { path: '/pdf/images-to-pdf/', heading: 'Images to PDF' },
  { path: '/pdf/watermark/', heading: 'Watermark PDF' },
  { path: '/pdf/page-numbers/', heading: 'Add page numbers to PDF' },
  { path: '/pdf/pdf-to-images/', heading: 'PDF to images' },
  { path: '/pdf/extract-text/', heading: 'Extract text from PDF' },
  { path: '/pdf/crop-pdf/', heading: 'Crop PDF' },
  { path: '/pdf/resize-pdf/', heading: 'Resize PDF' },
  { path: '/pdf/flip-pdf/', heading: 'Flip PDF' },
  { path: '/pdf/split-pdf-in-half/', heading: 'Split PDF in half' },
  { path: '/pdf/n-up-pdf/', heading: 'N-up PDF' },
  { path: '/pdf/pdf-headers-footers/', heading: 'PDF headers and footers' },
  { path: '/pdf/pdf-bates-numbering/', heading: 'PDF Bates numbering' },
  { path: '/pdf/text-to-pdf/', heading: 'Text to PDF' },
  { path: '/', heading: 'Private by design. Ready offline.' },
  { path: '/pdf/merge/', heading: 'Merge PDF' },
  { path: '/pdf/studio/', heading: 'PDF Studio' },
  { path: '/privacy/', heading: undefined },
  { path: '/pdf/', heading: 'PDF tools' },
  { path: '/how-it-works/', heading: 'How local processing works' },
  { path: '/offline/', heading: 'Offline' },
];

test.describe('routes', () => {
  for (const route of PAGES) {
    test(`${route.path} is static, accessible, and loads nothing external`, async ({
      page,
      context,
    }) => {
      const network = await watchNetwork(context);
      // Analytics are on by default on information pages; analytics-consent.spec.ts covers them.
      await context.addInitScript(() =>
        localStorage.setItem('kitolune-analytics-consent', 'denied'),
      );
      const response = await page.goto(route.path);
      expect(response?.status()).toBe(200);
      const html = await response!.text();
      expect(html).toContain('<h1');
      expect(html).toMatch(/<meta name="robots" content="(?:no)?index, follow"\/>/);
      if (route.heading)
        await expect(page.getByRole('heading', { level: 1, name: route.heading })).toBeVisible();
      await page.waitForLoadState('networkidle');
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        results.violations.map((violation) => `${violation.id}: ${violation.nodes.length}`),
      ).toEqual([]);
      expect(network.external).toEqual([]);
    });
  }

  test('unknown and unpublished paths return a real 404', async ({ page }) => {
    for (const path of ['/definitely-missing/', '/pdf/encrypt-pdf/']) {
      const response = await page.goto(path);
      expect(response?.status()).toBe(404);
      await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    }
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze();
    expect(results.violations.map((violation) => violation.id)).toEqual([]);
  });

  test('dark theme keeps the pages accessible', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/pdf/merge/');
    const results = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
    expect(
      results.violations.map((violation) => `${violation.id}: ${violation.nodes.length}`),
    ).toEqual([]);
  });

  test('merge page is keyboard reachable', async ({ page }) => {
    await page.goto('/pdf/merge/');
    const tab = 'Tab';
    await page.keyboard.press(tab);
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
    const input = page.locator('input[type="file"]');
    for (let presses = 0; presses < 30; presses += 1) {
      await page.keyboard.press(tab);
      if (await input.evaluate((element) => element === document.activeElement)) break;
    }
    await expect(input).toBeFocused();
  });
});
