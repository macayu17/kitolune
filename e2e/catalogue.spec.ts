import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { ORIGIN } from './support';

test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });

test('categories, search and availability distinguish real tools from coming-soon cards', async ({
  page,
}) => {
  const external: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin !== ORIGIN && url.protocol !== 'data:') external.push(request.url());
  });
  await page.goto('/');
  const catalogue = page.getByRole('region', { name: 'Find your next tool' });
  const categories = page.getByRole('group', { name: 'Tool categories' });
  await categories.getByRole('button', { name: 'PDF tools', exact: true }).click();
  await expect(catalogue.getByRole('heading', { name: 'Image tools', exact: true })).toHaveCount(0);
  await expect(
    catalogue.getByRole('heading', { name: 'Page management', exact: true }),
  ).toBeVisible();
  await expect(
    catalogue.getByRole('heading', { name: 'Repair & size', exact: true }),
  ).toBeVisible();
  await catalogue.getByRole('combobox', { name: 'Availability' }).selectOption('all');
  await expect(
    catalogue.getByRole('heading', { name: 'Security & privacy', exact: true }),
  ).toBeVisible();
  const future = catalogue.getByRole('article').filter({ hasText: 'Word to PDF' });
  await expect(future).toContainText('Coming soon');
  await expect(future.getByRole('link')).toHaveCount(0);
  await expect(catalogue.getByRole('link').filter({ hasText: 'Merge PDF' })).toHaveAttribute(
    'href',
    '/pdf/merge/',
  );
  await catalogue.getByRole('combobox', { name: 'Availability' }).selectOption('available');
  await expect(
    catalogue.locator('.tool-status-badge').filter({ hasText: 'Coming soon' }),
  ).toHaveCount(0);
  await categories.getByRole('button', { name: 'Image tools', exact: true }).click();
  await expect(catalogue.getByRole('link').filter({ hasText: 'Resize image' })).toBeVisible();
  await catalogue.getByRole('combobox', { name: 'Availability' }).selectOption('soon');
  await expect(catalogue.locator('.catalog-grid a')).toHaveCount(0);
  await catalogue.getByRole('searchbox', { name: 'Search the catalogue' }).fill('HEIC');
  await expect(catalogue.getByRole('status')).toHaveText('1 tool shown');
  await expect(catalogue.getByRole('article')).toContainText('HEIC to JPG');
  await catalogue.getByRole('searchbox').fill('no-such-tool');
  await expect(catalogue.getByText('No tools match.', { exact: false })).toBeVisible();
  expect(external).toEqual([]);
});

test('catalogue fits desktop and mobile in both themes with accessible controls', async ({
  page,
}, testInfo) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    for (const theme of ['light', 'dark']) {
      // Desktop shows theme radios; the phone layout shows one button naming the theme it switches to.
      const radio = page.locator(
        `[data-tooltip="${theme[0]!.toUpperCase()}${theme.slice(1)} theme"]`,
      );
      if (await radio.isVisible()) {
        await expect(page.getByRole('radio', { name: theme, exact: true })).toBeEnabled();
        await radio.click();
      } else {
        const toggle = page.getByRole('button', { name: `Switch to ${theme} theme`, exact: true });
        const other = page.getByRole('button', {
          name: `Switch to ${theme === 'light' ? 'dark' : 'light'} theme`,
          exact: true,
        });
        // In system mode the button offers only the opposite theme, so pass through it first.
        if (!(await toggle.count()) && (await other.count())) {
          await other.click();
          await expect(toggle).toBeVisible();
        }
        await toggle.click();
      }
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      expect(
        await page.evaluate(() =>
          getComputedStyle(document.documentElement).getPropertyValue('--page').trim(),
        ),
      ).toBe(theme === 'dark' ? '#0b0c12' : '#f6f7fb');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      expect((await page.locator('.dashboard-main').boundingBox())!.width).toBeLessThanOrEqual(
        1040,
      );
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(results.violations.map((item) => `${item.id}: ${item.nodes.length}`)).toEqual([]);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: testInfo.outputPath(`catalogue-${width}-${theme}.png`) });
    }
  }
  await page
    .getByRole('group', { name: 'Tool categories' })
    .getByRole('button', { name: 'PDF tools', exact: true })
    .click();
  const aligned = await page.locator('.catalogue-item .compact-tile').evaluateAll((tiles) =>
    tiles.slice(0, 12).map((tile) => {
      const icon = tile.querySelector('.tool-symbol')!.getBoundingClientRect();
      const title = tile.querySelector('.tool-link-title')!.getBoundingClientRect();
      return Math.abs(icon.y + icon.height / 2 - title.y - title.height / 2);
    }),
  );
  expect(aligned.length).toBeGreaterThan(0);
  expect(Math.max(...aligned)).toBeLessThan(3);
  await page.getByRole('searchbox', { name: 'Search the catalogue' }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('combobox', { name: 'Availability' })).toBeFocused();
  for (const route of ['/pdf/word-to-pdf/', '/developer/html-minifier/', '/pdf/encrypt-pdf/']) {
    expect((await page.goto(route))?.status()).toBe(404);
  }
});
