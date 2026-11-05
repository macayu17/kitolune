import { expect, test } from '@playwright/test';

for (const [platform, label, modifier] of [
  ['Win32', 'Ctrl K', 'Control'],
  ['Linux x86_64', 'Ctrl K', 'Control'],
  ['MacIntel', '⌘ K', 'Meta'],
]) {
  test(`search shortcut is centered and functional on ${platform}`, async ({ page }, testInfo) => {
    await page.addInitScript((value) => {
      Object.defineProperty(navigator, 'platform', { value, configurable: true });
    }, platform!);
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const route of ['/', '/utilities/length-converter/']) {
      await page.goto(route);
      const control = page.locator('.search-control:visible');
      const badge = control.locator('kbd');
      await expect(badge).toHaveText(label!);
      const badgeBox = (await badge.boundingBox())!;
      const buttonBox = (await control
        .getByRole('button', { name: 'Search tools' })
        .boundingBox())!;
      expect(
        Math.abs(badgeBox.y + badgeBox.height / 2 - buttonBox.y - buttonBox.height / 2),
      ).toBeLessThanOrEqual(1);
      const textBox = (await control.locator('.search-trigger > span').boundingBox())!;
      expect(badgeBox.x).toBeGreaterThan(textBox.x + textBox.width);
      await page.keyboard.press(`${modifier}+k`);
      await expect(page.getByRole('dialog', { name: 'Find a tool' })).toBeVisible();
      await expect(
        page.getByRole('dialog').getByRole('textbox', { name: 'Search tools' }),
      ).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }
    await page.goto('/');
    await expect(page.locator('.search-control:visible kbd')).toHaveText(label!);
    await page.screenshot({ path: testInfo.outputPath(`shortcut-${platform}.png`) });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.search-control:visible kbd')).toBeHidden();
    await page.getByRole('button', { name: 'Search tools' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
  });
}
