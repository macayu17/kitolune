import { expect, test } from '@playwright/test';

test('new artwork is displayed on PDF cards and the matching tool pages', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('group', { name: 'Tool categories' })
    .getByRole('button', { name: 'PDF tools', exact: true })
    .click();
  for (const [id, route] of [
    ['pdf-to-images', '/pdf/pdf-to-images/'],
    ['pdf-studio', '/pdf/studio/'],
  ]) {
    const card = page.locator(`.catalog-grid a[href="${route}"]`);
    await card.scrollIntoViewIfNeeded();
    const image = card.locator('img.tool-illustration');
    await expect(image).toHaveAttribute('src', `/illustrations/tools/${id}.webp`);
    await expect
      .poll(() => image.evaluate((node) => (node as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
    await card.screenshot({ path: `.bench/card-${id}.png` });
  }
  for (const [id, route] of [
    ['pdf-to-images', '/pdf/pdf-to-images/'],
    ['pdf-studio', '/pdf/studio/'],
  ]) {
    await page.goto(route!);
    const image = page.locator('.tool-workspace-title img.tool-illustration');
    await expect(image).toHaveAttribute('src', `/illustrations/tools/${id}.webp`);
    await expect
      .poll(() => image.evaluate((node) => (node as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
    await page.screenshot({ path: `.bench/page-${id}.png`, fullPage: true });
  }
});
