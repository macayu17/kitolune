import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { installEgressTrap, readTrap, waitForOfflineCore, watchNetwork } from './support';

test('percentage and age calculations from the homepage produce usable results', async ({
  page,
}) => {
  await page.goto('/utilities/percentage-calculator/');
  await page.getByLabel('Percentage', { exact: true }).fill('12.5');
  await page.getByLabel('Value', { exact: true }).fill('240');
  await page.getByRole('button', { name: 'Calculate', exact: true }).click();
  await expect(page.locator('.text-preview')).toHaveText('30');
  await page.goto('/utilities/age-calculator/');
  await page.getByLabel('Birth date', { exact: true }).fill('2000-01-01');
  await page.getByRole('button', { name: 'Calculate', exact: true }).click();
  await expect(page.locator('.text-preview')).toHaveText(
    `${new Date().getUTCFullYear() - 2000} years`,
  );
  await page.getByLabel('Birth date', { exact: true }).fill('9999-01-01');
  await page.getByRole('button', { name: 'Calculate', exact: true }).click();
  await expect(page.locator('main').getByRole('alert')).toContainText('future');
});

test('converters run real worker calculations, switch units, and stay private', async ({
  page,
  context,
  browserName,
}) => {
  const network = await watchNetwork(context);
  await installEgressTrap(context);
  for (const [id, value, from, to, expected] of [
    ['length-converter', '12', 'in', 'ft', '1 ft'],
    ['weight-converter', '1', 'lb', 'g', '453.59237 g'],
    ['temperature-converter', '300', 'k', 'c', '26.85 °C'],
    ['speed-converter', '60', 'mph', 'kmh', '96.56064 km/h'],
    ['area-converter', '1', 'ha', 'm2', '10000 m²'],
    ['volume-converter', '1', 'ukgal', 'l', '4.54609 L'],
    ['bytes-converter', '1', 'mib', 'b', '1048576 B'],
  ]) {
    await page.goto(`/utilities/${id}/`);
    await expect(page.getByLabel('Value', { exact: true })).toBeEnabled();
    await page.getByLabel('From', { exact: true }).selectOption(from!);
    await page.getByLabel('To', { exact: true }).selectOption(to!);
    await page.getByLabel('Value', { exact: true }).fill(value!);
    await expect(page.locator('.converter-result output')).toHaveText(expected!);
    expect(await page.title()).toMatch(/Kitolune$/);
  }
  await page.goto('/utilities/unit-converter/');
  await page.getByLabel('Measurement').selectOption('temperature-converter');
  await page.getByLabel('Value', { exact: true }).fill('100');
  await expect(page.locator('output')).toHaveText('212 °F');
  await page.getByLabel('From', { exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Swap units' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.getByLabel('Value', { exact: true }).fill('32');
  await expect(page.locator('output')).toHaveText('0 °C');
  await page.getByLabel('Value', { exact: true }).fill('-500');
  await expect(page.locator('main').getByRole('alert')).toContainText('absolute zero');
  await page.getByLabel('Value', { exact: true }).fill('');
  await expect(page.locator('main').getByRole('alert')).toHaveCount(0);
  await expect(page.locator('output')).toContainText('appears here');
  await page.getByLabel('Measurement').selectOption('length-converter');
  await page.getByLabel('Value', { exact: true }).fill('73192648.125');
  await expect(page.locator('output')).toHaveText(/ft$/);
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const expected = await page.locator('output').textContent();
    await page.getByRole('button', { name: 'Copy result' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Copied result.' })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(expected);
  }
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toContain('73192648.125');
  expect(JSON.stringify(await readTrap(page))).not.toContain('73192648.125');
});

test('converter fits both themes and mobile, has accessible controls, and runs after offline reload', async ({
  page,
  context,
}, testInfo) => {
  await page.goto('/utilities/length-converter/');
  await waitForOfflineCore(page);
  for (const theme of ['light', 'dark']) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page
      .locator(`.theme-switch label[data-tooltip="${theme === 'light' ? 'Light' : 'Dark'} theme"]`)
      .click();
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.getByLabel('Value', { exact: true }).fill('5');
      await expect(page.locator('output')).toHaveText('16.4041994751 ft');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      expect(
        (await new AxeBuilder({ page }).include('.unit-converter').analyze()).violations,
      ).toEqual([]);
      await page.screenshot({ path: testInfo.outputPath(`converter-${theme}-${width}.png`) });
    }
  }
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByLabel('Value', { exact: true })).toBeEnabled();
  await page.getByLabel('From', { exact: true }).selectOption('mi');
  await page.getByLabel('To', { exact: true }).selectOption('km');
  await page.getByLabel('Value', { exact: true }).fill('1');
  await expect(page.locator('output')).toHaveText('1.609344 km');
});
