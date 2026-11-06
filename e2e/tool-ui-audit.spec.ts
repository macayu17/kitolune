import { writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
// Generate from the live registry with node scripts/tool-ux-inventory.mjs first.
const { tools } = JSON.parse(
  readFileSync(new URL('../.bench/tool-ux-inventory.json', import.meta.url), 'utf8'),
) as { tools: Array<{ id: string; route: string; status: string }> };

test('inventory every implemented tool surface at desktop and mobile widths', async ({
  page,
}, testInfo) => {
  test.setTimeout(600000);
  const entries = tools.filter((tool) => tool.status === 'implemented');
  const report: unknown[] = [];
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const tool of entries) {
      errors.length = 0;
      const response = await page.goto(tool.route);
      await expect(page.locator('main')).toBeVisible();
      await expect(page.locator('.theme-switch')).toBeEnabled();
      await page.evaluate(() => document.fonts.ready);
      const surface = await page.locator('main').evaluate((main) => ({
        headings: Array.from(main.querySelectorAll('h1')).map((h) => h.textContent),
        textLength: main.textContent?.trim().length ?? 0,
        hints: Array.from(
          main.querySelectorAll('[data-tooltip],button[aria-label],a[aria-label]'),
        ).map((e) => ({
          text: e.getAttribute('data-tooltip') || e.getAttribute('aria-label'),
          tag: e.tagName,
        })),
        fileInputs: main.querySelectorAll('input[type="file"]').length,
        overflow: document.documentElement.scrollWidth > innerWidth,
      }));
      report.push({
        id: tool.id,
        route: tool.route,
        width,
        status: response?.status(),
        ...surface,
        errors: [...errors],
      });
    }
  }
  await writeFile(testInfo.outputPath('tool-surfaces.json'), JSON.stringify(report, null, 2));
  expect(report.length).toBe(entries.length * 2);
});
