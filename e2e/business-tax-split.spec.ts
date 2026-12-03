import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { installEgressTrap, readTrap, waitForOfflineCore, watchNetwork } from './support';

test('tax split reconciles, downloads, validates and keeps private names local', async ({
  page,
  context,
}, testInfo) => {
  const network = await watchNetwork(context);
  await installEgressTrap(context);
  await page.goto('/business/tax-split/');
  const amount = page.getByLabel('Amount', { exact: true });
  await amount.fill('118');
  await page.getByLabel('Tax rate (%)', { exact: true }).fill('18');
  const marker = 'Private allocation 73192846';
  await page.getByLabel('Component A name', { exact: true }).fill(marker);
  const calculate = page.getByRole('button', { name: 'Calculate', exact: true });
  await calculate.click();
  const metrics = page.locator('.business-metrics');
  await expect(metrics).toContainText('100.00');
  await expect(metrics).toContainText(`${marker} (50%)9.00`);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download result', exact: true }).click(),
  ]);
  expect(await readFile((await download.path())!, 'utf8')).toBe(
    `Net amount: 100.00\nTax total: 18.00\n${marker} (50%): 9.00\nComponent B (50%): 9.00\nTotal amount: 118.00`,
  );
  await amount.fill('0.05');
  // Results follow the inputs: the 118 result must not stay on screen.
  await expect(metrics).not.toContainText('100.00');
  await page.getByLabel('Tax basis', { exact: true }).selectOption('added');
  await page.getByLabel('Tax rate (%)', { exact: true }).fill('10');
  await calculate.click();
  await expect(metrics).toContainText(`${marker} (50%)0.01`);
  await expect(metrics).toContainText('Component B (50%)0.00');
  await page.getByLabel('Component B name', { exact: true }).fill(marker.toLowerCase());
  await calculate.click();
  await expect(page.locator('.tool-panel').getByRole('alert')).toBeVisible();
  await expect(amount).toHaveValue('0.05');
  await page.getByLabel('Component B name', { exact: true }).fill('R'.repeat(40));
  await calculate.click();
  for (const theme of ['light', 'dark']) {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page
      .locator(`.theme-switch label[data-tooltip="${theme === 'light' ? 'Light' : 'Dark'} theme"]`)
      .click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(amount).toHaveCSS(
      'background-color',
      theme === 'dark' ? 'rgb(11, 12, 18)' : 'rgb(246, 247, 251)',
    );
    await expect
      .poll(() => page.evaluate(() => document.documentElement.matches(':active-view-transition')))
      .toBe(false);
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
    expect((await new AxeBuilder({ page }).include('.tool-panel').analyze()).violations).toEqual(
      [],
    );
    await page.screenshot({ path: testInfo.outputPath(`tax-${theme}.png`), fullPage: true });
  }
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toContain(marker);
  expect(JSON.stringify(await readTrap(page))).not.toContain(marker);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(marker);
});

test('tax split works after a cold offline reload', async ({ page, context }) => {
  await page.goto('/business/tax-split/');
  await waitForOfflineCore(page);
  await context.setOffline(true);
  await page.reload();
  await page.getByLabel('Amount', { exact: true }).fill('100');
  await page.getByLabel('Tax rate (%)', { exact: true }).fill('7.125');
  await page.getByLabel('Tax basis', { exact: true }).selectOption('added');
  await page.getByLabel('Component A share (%)', { exact: true }).fill('33.3333');
  await page.getByRole('button', { name: 'Calculate', exact: true }).click();
  await expect(page.locator('.business-metrics')).toContainText('Component A (33.3333%)2.38');
  await expect(page.locator('.business-metrics')).toContainText('Component B (66.6667%)4.75');
  await expect(page.locator('.business-metrics')).toContainText('Total amount107.13');
});
