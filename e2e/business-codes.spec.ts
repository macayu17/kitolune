import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { BarcodeFormat } from '@zxing/library';
import { decodeCode } from '../tests/support/code-decoder';
import { installEgressTrap, readTrap, waitForOfflineCore, watchNetwork } from './support';

test('business codes export independently readable SVG/PNG without leaking content', async ({
  page,
  context,
}, testInfo) => {
  test.setTimeout(240000);
  const network = await watchNetwork(context);
  await installEgressTrap(context);
  await page.goto('/business/qr-code-generator/');
  const marker = 'https://example.test/private-73192846';
  await page.getByLabel('Website URL', { exact: true }).fill(marker);
  const generate = page.getByRole('button', { name: 'Generate QR code', exact: true });
  await generate.click();
  await expect(page.getByAltText('Generated QR code')).toBeVisible();
  for (const type of ['SVG', 'PNG']) {
    const downloadEvent = page.waitForEvent('download');
    await page
      .getByRole(type === 'SVG' ? 'link' : 'button', { name: `Download ${type}`, exact: true })
      .click();
    const download = await downloadEvent;
    expect(
      await decodeCode(await readFile((await download.path())!), BarcodeFormat.QR_CODE, false),
    ).toBe(marker);
  }
  await page.getByText('Appearance & export', { exact: true }).click();
  await page.getByLabel('Rounded modules', { exact: true }).check();
  await generate.click();
  const roundEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PNG', exact: true }).click();
  expect(
    await decodeCode(
      await readFile((await (await roundEvent).path())!),
      BarcodeFormat.QR_CODE,
      false,
    ),
  ).toBe(marker);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: testInfo.outputPath('qr-desktop.png'), fullPage: true });
  for (const theme of ['dark', 'light']) {
    await page
      .locator(`.theme-switch label[data-tooltip="${theme === 'dark' ? 'Dark' : 'Light'} theme"]`)
      .click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect
      .poll(() =>
        page
          .getByLabel('Website URL', { exact: true })
          .evaluate((node) => getComputedStyle(node).backgroundColor),
      )
      .toBe(theme === 'dark' ? 'rgb(19, 21, 29)' : 'rgb(255, 255, 255)');
    expect((await new AxeBuilder({ page }).include('.code-studio').analyze()).violations).toEqual(
      [],
    );
    await page.screenshot({ path: testInfo.outputPath(`qr-${theme}.png`), fullPage: true });
  }
  await page.getByLabel('Website URL', { exact: true }).fill('javascript:alert(1)');
  await expect(page.getByRole('link', { name: 'Download SVG', exact: true })).toHaveCount(0);
  await generate.click();
  await expect(page.locator('.code-studio').getByRole('alert')).toBeVisible();
  await page.getByLabel('Content type').selectOption('wifi');
  await page.getByLabel('Network name', { exact: true }).fill('local-73192846');
  await page.getByLabel('Network password', { exact: true }).fill('private-73192846');
  await generate.click();
  await expect(page.getByAltText('Generated QR code')).toBeVisible();

  await page.goto('/business/vcard-qr/');
  await page.getByLabel('First name', { exact: true }).fill('Synthetic');
  await page.getByLabel('Last name', { exact: true }).fill('Example');
  await page.getByRole('button', { name: 'Generate QR code', exact: true }).click();
  await expect(page.getByAltText('Generated QR code')).toBeVisible();
  const cardEvent = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download SVG', exact: true }).click();
  expect(await decodeCode(await readFile((await (await cardEvent).path())!))).toContain(
    'FN:Synthetic Example',
  );

  await page.goto('/business/barcode-generator/');
  for (const [format, value, decoder] of [
    ['code128', 'private-73192846', BarcodeFormat.CODE_128],
    ['ean13', '5901234123457', BarcodeFormat.EAN_13],
    ['ean8', '96385074', BarcodeFormat.EAN_8],
    ['upca', '036000291452', BarcodeFormat.UPC_A],
    ['code39', 'KITOLUNE42', BarcodeFormat.CODE_39],
  ] as const) {
    await page.getByLabel('Barcode format', { exact: true }).selectOption(format);
    await page.getByLabel('Value', { exact: true }).fill(value);
    await page.getByRole('button', { name: 'Generate barcode', exact: true }).click();
    await expect(page.getByAltText('Generated barcode')).toBeVisible();
    const downloaded = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download PNG', exact: true }).click();
    expect(await decodeCode(await readFile((await (await downloaded).path())!), decoder)).toBe(
      value,
    );
  }
  await page.getByLabel('Barcode format', { exact: true }).selectOption('ean13');
  await page.getByLabel('Value', { exact: true }).fill('5901234123458');
  await page.getByRole('button', { name: 'Generate barcode', exact: true }).click();
  await expect(page.locator('.code-studio').getByRole('alert')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.code-studio').getByRole('alert')).not.toContainText('bwipp.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect((await new AxeBuilder({ page }).include('.code-studio').analyze()).violations).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('barcode-mobile.png'), fullPage: true });
  expect(network.external).toEqual([]);
  expect(JSON.stringify(network.requests)).not.toContain('73192846');
  expect(network.requests.filter((request) => request.method !== 'GET')).toEqual([]);
  expect(JSON.stringify(await readTrap(page))).not.toContain('73192846');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('73192846');
  await waitForOfflineCore(page);
  await context.setOffline(true);
  for (const id of ['qr-code-generator', 'vcard-qr', 'barcode-generator']) {
    await page.goto(`/business/${id}/`);
    if (id === 'barcode-generator')
      await page.getByLabel('Value', { exact: true }).fill('OFFLINE42');
    else if (id === 'vcard-qr')
      await page.getByLabel('First name', { exact: true }).fill('Offline');
    else await page.getByLabel('Website URL', { exact: true }).fill('https://example.test/offline');
    await page
      .getByRole('button', {
        name: id === 'barcode-generator' ? 'Generate barcode' : 'Generate QR code',
        exact: true,
      })
      .click();
    await expect(page.getByRole('link', { name: 'Download SVG', exact: true })).toBeVisible();
  }
});
