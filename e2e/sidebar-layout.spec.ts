import { expect, test } from '@playwright/test';

test('workspace navigation has the requested order and category badges stay within their rows', async ({
  page,
}) => {
  for (const width of [1440, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.locator('.dashboard-views > *')).toHaveText([
      'Home',
      'Favorites',
      'Workflows',
      'Recent & saved',
    ]);
    const rows = page.locator('.category-filters > button:has(.nav-count)');
    for (let index = 0; index < (await rows.count()); index++) {
      const row = rows.nth(index);
      await row.scrollIntoViewIfNeeded();
      const bounds = (await row.boundingBox())!;
      const badge = row.locator('.nav-count');
      const box = (await badge.boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width);
      expect(await badge.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
        true,
      );
    }
  }
});
