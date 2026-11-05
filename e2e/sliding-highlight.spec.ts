import { test, expect, type Locator } from '@playwright/test';

test('All categories tracks the reading position and keeps the current sidebar row visible', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 820 });
  await page.goto('/');
  const categories = page.getByRole('group', { name: 'Tool categories', exact: true });
  await categories.getByRole('button', { name: 'All categories', exact: true }).click();
  for (const [id, name] of [
    ['images', 'Image tools'],
    ['utilities', 'Utilities'],
    ['pdf', 'PDF tools'],
  ]) {
    await page.locator(`[data-catalogue-category="${id}"]`).evaluate((section) =>
      window.scrollTo({
        top: section.getBoundingClientRect().top + scrollY - innerHeight * 0.15,
      }),
    );
    const row = categories.getByRole('button', { name, exact: true });
    await expect(row).toHaveAttribute('aria-current', 'location');
    await expect(
      categories.getByRole('button', { name: 'All categories', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect
      .poll(async () => {
        const [item, root] = await Promise.all([
          row.boundingBox(),
          page.locator('.dashboard-navigation-scroll').boundingBox(),
        ]);
        return (
          !!item &&
          !!root &&
          item.y >= root.y - 1 &&
          item.y + item.height <= root.y + root.height + 1
        );
      })
      .toBe(true);
  }
  await categories.getByRole('button', { name: 'PDF tools', exact: true }).click();
  await expect(page.locator('[data-catalogue-category]')).toHaveCount(1);
});

test('OSS-style list highlight follows rows, fades outside and respects reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const root = page.locator('.curated-tools .hover-rows');
  const rows = root.locator('[data-hover-row]');
  const indicator = root.locator('.sliding-highlight');
  await rows.first().hover();
  await aligned(indicator, rows.first());
  const position = await rows.nth(3).boundingBox();
  await rows.nth(3).hover();
  await aligned(indicator, rows.nth(3));
  expect(await rows.nth(3).boundingBox()).toEqual(position);
  await page.locator('#curated-heading').hover();
  await expect(indicator).toHaveCSS('opacity', '0');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await rows.first().getByRole('link').focus();
  await aligned(indicator, rows.first());
  await expect(indicator).toHaveCSS('transition-duration', '0s');
});

test('search results get a working highlight when their dialog mounts', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog');
  const root = dialog.locator('.hover-rows');
  await expect(root).toBeVisible();
  await root.locator('[data-hover-row]').nth(1).hover();
  await aligned(root.locator('.sliding-highlight'), root.locator('[data-hover-row]').nth(1));
  await dialog.getByRole('textbox', { name: 'Search tools' }).fill('merge');
  await root.locator('[data-hover-row]').first().hover();
  await aligned(root.locator('.sliding-highlight'), root.locator('[data-hover-row]').first());
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

async function aligned(indicator: Locator, target: Locator) {
  await expect
    .poll(async () => {
      const [a, b] = await Promise.all([indicator.boundingBox(), target.boundingBox()]);
      return (
        !!a &&
        !!b &&
        Math.abs(a.x - b.x) < 1 &&
        Math.abs(a.y - b.y) < 1 &&
        Math.abs(a.width - b.width) < 1 &&
        Math.abs(a.height - b.height) < 1
      );
    })
    .toBe(true);
}

test('theme highlight slides without changing theme on hover or leaving a mouse focus outline', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const root = page.locator('.dashboard-utilities .theme-switch');
  const indicator = root.locator('.sliding-highlight');
  const system = root.getByTitle('System theme', { exact: true });
  const dark = root.getByTitle('Dark theme', { exact: true });
  await aligned(indicator, system);
  await dark.hover();
  await aligned(indicator, dark);
  await expect(root.getByRole('radio', { name: 'system', exact: true })).toBeChecked();
  expect(await indicator.evaluate((el) => getComputedStyle(el).transitionProperty)).toContain(
    'transform',
  );
  await dark.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(dark).toHaveCSS('outline-style', 'none');
  await system.hover();
  await aligned(indicator, system);
  await page.locator('.dashboard-utilities').hover();
  await aligned(indicator, dark);
  await page.keyboard.press('Tab');
  await root.getByRole('radio', { name: 'dark', exact: true }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(root.getByRole('radio', { name: 'light', exact: true })).toBeChecked();
  await expect(root.getByTitle('Light theme', { exact: true })).toHaveCSS('outline-style', 'solid');
  await root.getByTitle('Light theme', { exact: true }).click();
  await expect(root.getByTitle('Light theme', { exact: true })).toHaveCSS('outline-style', 'none');
});

test('one sidebar highlight follows hovered rows and returns to the chosen tool category', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const sidebar = page.getByRole('complementary', { name: 'Browse toolkit' });
  const indicator = sidebar.locator('.dashboard-navigation-scroll > .sliding-highlight');
  const home = sidebar.getByRole('button', { name: 'Home', exact: true });
  const pdf = sidebar.getByRole('button', { name: 'PDF tools', exact: true });
  const images = sidebar.getByRole('button', { name: 'Image tools', exact: true });
  await aligned(indicator, home);
  await pdf.hover();
  await aligned(indicator, pdf);
  await expect(pdf).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(pdf).toHaveCSS('transform', 'none');
  await images.hover();
  await aligned(indicator, images);
  await images.click();
  await page.locator('.dashboard-utilities').hover();
  await aligned(indicator, images);
  await sidebar.getByRole('button', { name: 'Collapse sidebar', exact: true }).click();
  await aligned(indicator, images);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: '.bench/sliding-highlight-mobile.png', fullPage: false });
});

test('reduced motion uses immediate theme and sidebar highlights', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const navigation = page.locator('.dashboard-navigation-scroll');
  const indicator = navigation.locator(':scope > .sliding-highlight');
  const current = navigation.getByRole('button', { name: 'Home', exact: true });
  const privacy = navigation.getByRole('button', { name: 'PDF tools', exact: true });
  await aligned(indicator, current);
  await privacy.hover();
  await aligned(indicator, privacy);
  await expect(indicator).toHaveCSS('transition-duration', '0s');
  await page.locator('.dashboard-utilities').hover();
  await aligned(indicator, current);
  const theme = page.locator('.dashboard-utilities .theme-switch');
  await theme.getByTitle('Dark theme', { exact: true }).hover();
  await aligned(
    theme.locator('.sliding-highlight'),
    theme.getByTitle('Dark theme', { exact: true }),
  );
  await expect(theme.locator('.sliding-highlight')).toHaveCSS('transition-duration', '0s');
});
