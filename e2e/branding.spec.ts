import { expect, test } from '@playwright/test';

test('supplied SVG branding follows explicit and system themes and uses a symbol when collapsed', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page).toHaveTitle('Kitolune – Private PDF and file tools that work offline');
  const brand = page.locator('.dashboard-wordmark .wordmark-full');
  for (const theme of ['light', 'dark']) {
    await expect(page.getByRole('radio', { name: theme, exact: true })).toBeEnabled();
    await page
      .locator(`.theme-switch label[data-tooltip="${theme === 'dark' ? 'Dark' : 'Light'} theme"]`)
      .click();
    await expect(brand.locator(`.brand-${theme}`)).toBeVisible();
    await expect
      .poll(() =>
        brand.locator(`.brand-${theme}`).evaluate((img) => (img as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(0);
    await expect(brand.locator(`.brand-${theme === 'light' ? 'dark' : 'light'}`)).toBeHidden();
  }
  await page.locator('.theme-switch label[data-tooltip="System theme"]').click();
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(brand.locator('.brand-light')).toBeVisible();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(brand.locator('.brand-dark')).toBeVisible();
  await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).click();
  await expect(page.locator('.wordmark-short .brand-logo-mark')).toBeVisible();
  await expect(page.locator('.wordmark-full')).toBeHidden();
  await expect(page.locator('.wordmark-short .brand-dark')).toHaveAttribute(
    'src',
    '/branding/mark-dark.svg',
  );
  for (const asset of [
    '/branding/logo-light.svg',
    '/branding/logo-dark.svg',
    '/branding/mark-light.svg',
    '/branding/mark-dark.svg',
    '/icons/icon.svg',
  ]) {
    const response = await page.request.get(asset);
    expect(response.ok()).toBe(true);
    const svg = await response.text();
    expect(svg).toContain('viewBox=');
    expect(svg).toContain('<path');
    expect(svg).not.toMatch(/<(?:image|text|script|foreignObject)\b|data:image/);
  }
  for (const asset of [
    '/favicon.ico',
    '/icons/icon-180.png',
    '/icons/icon-192.png',
    '/icons/icon-512.png',
  ]) {
    expect((await page.request.get(asset)).ok()).toBe(true);
  }
  await page.goto('/images/screenshot-studio/');
  await expect(page.locator('.header-brand > .wordmark')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Screenshot Studio', exact: true })).toBeVisible();
});
