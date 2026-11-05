import { test, expect } from '@playwright/test';

test('tools use a single compact title bar and preserve working navigation', async ({ page }) => {
  for (const route of [
    '/images/screenshot-studio/',
    '/pdf/merge/',
    '/pdf/split/',
    '/pdf/rotate/',
    '/images/image-compress/',
    '/developer/json-formatter/',
    '/ai/text-similarity/',
    '/pdf/studio/',
  ]) {
    await page.goto(route);
    const header = page.locator('.site-header');
    await expect(header.locator('h1')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    expect((await header.boundingBox())!.height).toBeLessThanOrEqual(64);
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toHaveCount(0);
    await expect(header.getByRole('link', { name: 'All tools', exact: true })).toBeVisible();
    expect(await page.locator('.tool-context-row').count()).toBeLessThanOrEqual(1);
    if (route === '/images/screenshot-studio/')
      expect((await page.locator('.screenshot-studio').boundingBox())!.y).toBeLessThan(80);
  }
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto('/images/screenshot-studio/');
  await expect(page.locator('.site-header h1')).toBeVisible();
  expect((await page.locator('.site-header').boundingBox())!.height).toBeLessThanOrEqual(64);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('link', { name: 'All tools', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
});
