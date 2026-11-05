import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { trackToolOutputUrls, waitForOfflineCore, watchNetwork } from './support';

type Example = {
  id: string;
  fields: [string, string][];
  select?: [string, string];
  expected: string;
};
const examples: Example[] = [
  {
    id: 'prime-checker',
    fields: [['Integer', '12']],
    expected: 'Prime: No\nPrime factors: 2 × 2 × 3\nNext prime: 13',
  },
  {
    id: 'gcd-lcm',
    fields: [
      ['First integer', '12'],
      ['Second integer', '18'],
    ],
    expected: 'GCD: 6\nLCM: 36',
  },
  {
    id: 'factorial-calculator',
    fields: [['Integer n', '25']],
    expected: '15511210043330985984000000',
  },
  {
    id: 'exponent-calculator',
    fields: [
      ['Base or radicand', '-8'],
      ['Exponent or root degree', '3'],
    ],
    select: ['Operation', 'root'],
    expected: '-2',
  },
  {
    id: 'logarithm-calculator',
    fields: [
      ['Number', '8'],
      ['Base (e or a number)', '2'],
    ],
    expected: '3',
  },
  {
    id: 'modulo-calculator',
    fields: [
      ['Dividend', '-7'],
      ['Positive modulus', '3'],
    ],
    expected: 'Modulo: 2\nRemainder: -1\nTruncated quotient: -2',
  },
  {
    id: 'quadratic-solver',
    fields: [
      ['Coefficient a', '1'],
      ['Coefficient b', '0'],
      ['Coefficient c', '1'],
    ],
    expected: 'Roots: 0 + 1i, 0 - 1i',
  },
  {
    id: 'fraction-calculator',
    fields: [
      ['First fraction', '1/2'],
      ['Second fraction', '1/3'],
    ],
    select: ['Operation', '+'],
    expected: '5/6',
  },
  {
    id: 'weighted-average',
    fields: [
      ['Values', '80,90'],
      ['Weights', '1,3'],
    ],
    expected: '87.5',
  },
  {
    id: 'proportion-calculator',
    fields: [
      ['a (a:b = c:x)', '2'],
      ['b', '3'],
      ['c', '4'],
    ],
    expected: 'Simplified ratio: 2:3\nx = 6',
  },
  {
    id: 'unit-price',
    fields: [
      ['Pack A price', '10'],
      ['Pack A quantity', '4'],
      ['Pack B price', '12'],
      ['Pack B quantity', '6'],
    ],
    expected: 'Pack A: 2.5 per unit\nPack B: 2 per unit\nBetter value: Pack B',
  },
  {
    id: 'resolution-calculator',
    fields: [
      ['Width (pixels)', '1920'],
      ['Height (pixels)', '1080'],
      ['Diagonal (inches, optional)', '24'],
    ],
    expected: 'Pixels: 2073600\nMegapixels: 2.07\nAspect ratio: 16:9\nPixel density: 91.8 PPI',
  },
  {
    id: 'duration-calculator',
    fields: [['Durations (one per line or separated by +)', '1h 30m + 2:20:00']],
    expected: 'Total seconds: 13800\nISO 8601: PT3H50M',
  },
  {
    id: 'working-days',
    fields: [
      ['Start date', '2026-11-02'],
      ['End date', '2026-11-08'],
      ['Holidays (YYYY-MM-DD, one per line)', '2026-11-04\n2026-11-07'],
    ],
    expected: '4 working days',
  },
  {
    id: 'add-days',
    fields: [
      ['Start date', '2024-02-28'],
      ['Days to add (negative to subtract)', '2'],
    ],
    expected: '2024-03-01',
  },
];

async function fillExample(page: Page, example: Example) {
  for (const [label, value] of example.fields)
    await page.getByLabel(label, { exact: true }).fill(value);
  if (example.select)
    await page.getByLabel(example.select[0], { exact: true }).selectOption(example.select[1]);
  await page.getByRole('button', { name: 'Calculate', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Result ready. Your input is unchanged.');
  expect(await page.locator('pre.text-preview').textContent()).toBe(example.expected);
}

test.describe('math utility outputs', () => {
  test.use({ serviceWorkers: 'block' });
  test.beforeEach(async ({ page }) => trackToolOutputUrls(page));
  for (const example of examples) {
    test(`${example.id} computes, downloads, preserves input and releases resources`, async ({
      page,
      context,
    }) => {
      const network = await watchNetwork(context);
      await page.goto(`/utilities/${example.id}/`);
      await fillExample(page, example);
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('link', { name: 'Download result', exact: true }).click(),
      ]);
      expect(await readFile((await download.path())!, 'utf8')).toBe(example.expected);
      expect(download.suggestedFilename()).toBe(`kitolune-${example.id}.txt`);
      for (const [label, value] of example.fields)
        await expect(page.getByLabel(label, { exact: true })).toHaveValue(value);
      await expect
        .poll(() =>
          page.evaluate(
            () => (window as unknown as { activeToolUrls: Set<string> }).activeToolUrls.size,
          ),
        )
        .toBe(1);
      await page.getByLabel(example.fields[0]![0], { exact: true }).fill('');
      await expect(page.getByRole('link', { name: 'Download result', exact: true })).toHaveCount(0);
      await expect
        .poll(() =>
          page.evaluate(
            () => (window as unknown as { activeToolUrls: Set<string> }).activeToolUrls.size,
          ),
        )
        .toBe(0);
      expect(network.external).toEqual([]);
      expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
      expect(JSON.stringify(network.requests)).not.toContain('2026-11-04');
    });
  }
  test('all new math forms fit a phone viewport and keyboard can reach the action', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const example of examples) {
      await page.goto(`/utilities/${example.id}/`);
      await fillExample(page, example);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      const last = example.select
        ? page.getByLabel(example.select[0], { exact: true })
        : page.getByLabel(example.fields.at(-1)![0], { exact: true });
      await last.focus();
      await page.keyboard.press('Tab');
      await expect(page.locator('pre.text-preview')).toBeFocused();
      await page.keyboard.press('Tab');
      // WebKit can skip links in its native tab order; the action must still be reachable.
      if (
        await page
          .getByRole('link', { name: 'Download result', exact: true })
          .evaluate((link) => document.activeElement === link)
      )
        await page.keyboard.press('Tab');
      await expect(page.getByRole('button', { name: 'Calculate', exact: true })).toBeFocused();
    }
  });
});

test('all new math tools work offline after one verified install', async ({ page, context }) => {
  await page.goto('/');
  await waitForOfflineCore(page);
  await context.setOffline(true);
  try {
    for (const example of examples) {
      await page.goto(`/utilities/${example.id}/`);
      await fillExample(page, example);
    }
  } finally {
    await context.setOffline(false);
  }
});
