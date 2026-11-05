import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { installEgressTrap, readTrap, watchNetwork, waitForOfflineCore } from './support';

test('campaign links and interest work locally, fit mobile and reopen offline', async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(180000);
  const network = await watchNetwork(context);
  await installEgressTrap(context);
  await page.goto('/business/utm-builder/');
  await page
    .getByLabel('Website URL', { exact: true })
    .fill('https://private-marker-73192846.test/pricing?existing=1#details');
  for (const [label, value] of [
    ['Source', 'newsletter'],
    ['Medium', 'email'],
    ['Campaign', 'Launch & café'],
    ['Campaign ID (optional)', '42'],
    ['Term (optional)', 'two words'],
    ['Content (optional)', 'A/B'],
  ])
    await page.getByLabel(label!, { exact: true }).fill(value!);
  await page.getByRole('button', { name: 'Build link', exact: true }).click();
  const output = page.locator('.text-preview');
  await expect(output).toContainText('utm_id=42');
  const url = new URL((await output.textContent())!);
  expect(url.searchParams.get('utm_campaign')).toBe('Launch & café');
  expect(url.searchParams.get('existing')).toBe('1');
  expect(url.hash).toBe('#details');
  await expect(page.getByRole('button', { name: 'Copy link', exact: true })).toBeVisible();
  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download result', exact: true }).click();
  const downloaded = await downloadEvent;
  expect(downloaded.suggestedFilename()).toBe('kitolune-utm-builder.txt');
  expect(await readFile((await downloaded.path())!, 'utf8')).toBe(url.href);
  await page.screenshot({ path: testInfo.outputPath('utm-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect((await new AxeBuilder({ page }).include('.tool-panel').analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: testInfo.outputPath('utm-mobile.png'), fullPage: true });
  await page.getByLabel('Source', { exact: true }).fill('');
  await expect(page.getByRole('link', { name: 'Download result', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Build link', exact: true }).click();
  await expect(page.locator('.tool-panel').getByRole('alert')).toContainText('required');
  await expect(page.getByLabel('Website URL', { exact: true })).toHaveValue(
    /private-marker-73192846/,
  );
  expect(JSON.stringify(network.requests)).not.toContain('private-marker-73192846');
  expect(JSON.stringify(await readTrap(page))).not.toContain('private-marker-73192846');
  expect(network.external).toEqual([]);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    'private-marker-73192846',
  );

  await page.goto('/utilities/simple-interest/');
  await page.getByLabel('Principal', { exact: true }).fill('1000');
  await page.getByLabel('Annual interest (%)', { exact: true }).fill('5');
  await page.getByLabel('Time', { exact: true }).fill('24');
  await page.getByLabel('Time unit', { exact: true }).selectOption('months');
  await page.getByRole('button', { name: 'Calculate', exact: true }).click();
  await expect(page.locator('.business-results')).toContainText('1100.00');
  expect((await new AxeBuilder({ page }).include('.tool-panel').analyze()).violations).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('interest-mobile.png') });
  await waitForOfflineCore(page);
  await context.setOffline(true);
  await page.reload();
  await page.getByLabel('Principal', { exact: true }).fill('1000');
  await page.getByLabel('Annual interest (%)', { exact: true }).fill('5');
  await page.getByLabel('Time', { exact: true }).fill('365');
  await page.getByLabel('Time unit', { exact: true }).selectOption('days');
  await page.getByRole('button', { name: 'Calculate', exact: true }).click();
  await expect(page.locator('.business-results')).toContainText('1050.00');
  await page.goto('/business/utm-builder/');
  await page.getByLabel('Website URL', { exact: true }).fill('https://example.test/');
  for (const label of ['Source', 'Medium', 'Campaign'])
    await page.getByLabel(label, { exact: true }).fill('local');
  await page.getByRole('button', { name: 'Build link', exact: true }).click();
  await expect(output).toContainText('utm_source=local');
});
