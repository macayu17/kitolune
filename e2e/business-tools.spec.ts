import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  installEgressTrap,
  readTrap,
  trackToolOutputUrls,
  waitForOfflineCore,
  watchNetwork,
} from './support';
type Example = {
  id: string;
  fields: [string, string, string][];
  selects: [string, string, string][];
  expected: string;
};
const examples = JSON.parse(
  readFileSync(new URL('../data/business-calculator-cases.json', import.meta.url), 'utf8'),
) as Example[];
async function calculate(page: Page, example: Example) {
  for (const [, label, value] of example.fields)
    await page.getByLabel(label, { exact: true }).fill(value);
  for (const [, label, value] of example.selects)
    await page.getByLabel(label, { exact: true }).selectOption(value);
  await page.getByRole('button', { name: 'Calculate', exact: true }).click();
  await expect(page.locator('.business-results')).toBeVisible();
  const metrics = await page.locator('.business-metrics > div').evaluateAll((items) =>
    items
      .map((item) => {
        const label = item.querySelector('dt')!.textContent;
        const value = item.querySelector('dd')!.textContent;
        return label === 'Amount in words' ? value : `${label}: ${value}`;
      })
      .join('\n'),
  );
  expect(metrics).toBe(example.expected);
}

test.describe('business calculators', () => {
  test.use({ serviceWorkers: 'block' });
  test('all 16 calculators compute, download, preserve inputs and clean stale output', async ({
    page,
    context,
  }) => {
    test.setTimeout(180000);
    await trackToolOutputUrls(page);
    const network = await watchNetwork(context);
    await installEgressTrap(context);
    for (const example of examples) {
      await page.goto(`/business/${example.id}/`);
      await calculate(page, example);
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('link', { name: 'Download result', exact: true }).click(),
      ]);
      const report = await readFile((await download.path())!, 'utf8');
      expect(report.split('\n\n')[0]).toBe(example.expected);
      for (const [, label, value] of example.fields)
        await expect(page.getByLabel(label, { exact: true })).toHaveValue(value);
      if (example.id === 'mortgage-calculator') {
        const [csv] = await Promise.all([
          page.waitForEvent('download'),
          page.getByRole('link', { name: 'Download schedule (CSV)' }).click(),
        ]);
        const schedule = await readFile((await csv.path())!, 'utf8');
        expect(schedule.split('\n')).toHaveLength(13);
        expect(schedule).toContain('12,106.60,105.54,1.06,0.00');
      }
      await page.getByLabel(example.fields[0]![1], { exact: true }).fill('');
      await expect(page.locator('.business-results')).toHaveCount(0);
      await expect(page.getByRole('link', { name: 'Download result', exact: true })).toHaveCount(0);
      await expect
        .poll(() =>
          page.evaluate(
            () => (window as unknown as { activeToolUrls: Set<string> }).activeToolUrls.size,
          ),
        )
        .toBe(0);
      await page.getByRole('button', { name: 'Calculate', exact: true }).click();
      await expect(page.locator('.tool-panel').getByRole('alert')).toBeVisible();
    }
    await page.goto('/business/profit-margin/');
    await page.getByLabel('Cost', { exact: true }).fill('73192846.13');
    await page.getByLabel('Selling price', { exact: true }).fill('93192846.13');
    await page.getByRole('button', { name: 'Calculate', exact: true }).click();
    await expect(page.locator('.business-results')).toContainText('20000000.00');
    expect(network.external).toEqual([]);
    expect(JSON.stringify(network.requests)).not.toContain('73192846.13');
    expect(JSON.stringify(await readTrap(page))).not.toContain('73192846.13');
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('73192846.13');
  });
  test('forms are accessible in both themes and fit mobile', async ({ page }, testInfo) => {
    test.setTimeout(180000);
    for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.goto('/business/profit-margin/');
      await page
        .locator(
          `.theme-switch label[data-tooltip="${theme === 'light' ? 'Light' : 'Dark'} theme"]`,
        )
        .click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 1000 });
        for (const id of ['profit-margin', 'mortgage-calculator', 'amount-in-words']) {
          await page.goto(`/business/${id}/`);
          await calculate(
            page,
            examples.find((item) => item.id === id)!,
          );
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
          if (id === 'mortgage-calculator')
            await expect(page.locator('.business-payment-split')).toContainText(
              'Principal 93.8% · Interest 6.2%',
            );
          expect(
            await page
              .locator('.tool-panel')
              .evaluate(
                (panel) =>
                  getComputedStyle(panel).getPropertyValue('--surface') ===
                  getComputedStyle(document.documentElement).getPropertyValue('--surface'),
              ),
          ).toBe(true);
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBeLessThanOrEqual(width);
          expect(
            (await new AxeBuilder({ page }).include('.tool-panel').analyze()).violations,
          ).toEqual([]);
          if (id === 'profit-margin')
            await page.screenshot({ path: testInfo.outputPath(`business-${theme}-${width}.png`) });
        }
      }
    }
  });
});

test('sidebar order and every status badge fit the navigation rows', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('.dashboard-views > *')).toHaveText([
    'Home',
    'Favorites',
    'Workflows',
    'Recent & saved',
  ]);
  const rows = page.locator('.category-filters > button:has(.nav-count)');
  await expect(rows.first()).toHaveAttribute('data-category', 'pdf');
  await expect(rows.nth(1)).toHaveAttribute('data-category', 'images');
  await expect(rows.nth(2)).toHaveAttribute('data-category', 'utilities');
  for (let index = 0; index < (await rows.count()); index++) {
    const row = rows.nth(index);
    await row.scrollIntoViewIfNeeded();
    const bounds = (await row.boundingBox())!;
    const badge = (await row.locator('.nav-count').boundingBox())!;
    expect(badge.x + badge.width).toBeLessThanOrEqual(bounds.x + bounds.width);
    expect(
      await row.locator('.nav-count').evaluate((node) => node.scrollWidth <= node.clientWidth),
    ).toBe(true);
  }
  await page.getByRole('button', { name: 'Business tools', exact: true }).click();
  await expect(
    page.locator('.category-filters [data-category="business"] .nav-count'),
  ).toHaveAttribute('data-count', '35');
  await expect(page.getByRole('link', { name: /Profit margin/ }).first()).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('business-sidebar.png') });
});

test('all business calculators run on a cold offline page after installation', async ({
  page,
  context,
}) => {
  test.setTimeout(180000);
  await page.goto('/business/profit-margin/');
  await calculate(page, examples[0]!);
  await waitForOfflineCore(page);
  await context.setOffline(true);
  for (const example of examples) {
    await page.goto(`/business/${example.id}/`);
    await calculate(page, example);
  }
});
