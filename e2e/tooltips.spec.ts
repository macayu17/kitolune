import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('hints support keyboard, Escape, pointer travel, viewport bounds and cleanup', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  const collapse = page.getByRole('button', { name: 'Collapse sidebar', exact: true });
  await expect(collapse).toBeEnabled();
  await collapse.focus();
  const hint = page.getByRole('tooltip');
  await expect(hint).toHaveText('Collapse sidebar');
  const id = await hint.getAttribute('id');
  await expect(collapse).toHaveAttribute('aria-describedby', id!);
  await page.keyboard.press('Escape');
  await expect(hint).toHaveCount(0);
  await expect(collapse).not.toHaveAttribute('aria-describedby');
  await page.getByRole('button', { name: 'Home', exact: true }).focus();
  await expect(hint).toHaveText('Home');
  await collapse.hover();
  await expect(hint).toHaveText('Collapse sidebar');
  await hint.hover();
  await expect(hint).toHaveText('Collapse sidebar');
  await page.keyboard.press('Escape');
  await page.mouse.move(1000, 600);
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  await collapse.hover();
  await expect(hint).toHaveText('Collapse sidebar');
  await page.mouse.move(1000, 600);
  await expect(hint).toHaveCount(0);
  await page.goto('/images/screenshot-studio/');
  const undo = page.getByRole('button', { name: 'Undo', exact: true });
  await undo.hover();
  await expect(hint).toHaveText('Undo');
  await page.mouse.move(1000, 600);
  await expect(hint).toHaveCount(0);
  const looks = page.locator('.shot-look-grid [data-tooltip]');
  for (let i = 0; i < (await looks.count()); i++) {
    await looks.nth(i).focus();
    await expect(hint).toHaveText((await looks.nth(i).getAttribute('data-tooltip'))!);
    const bounds = (await hint.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(1440);
  }
  await page.keyboard.press('Escape');
  await expect(hint).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  // Phones show search as a labelled bar, so check the first visible icon-only control instead.
  const phoneIcon = page.locator('aside button[data-tooltip]:visible').first();
  await phoneIcon.focus();
  await expect(hint).toHaveText((await phoneIcon.getAttribute('data-tooltip'))!);
  const box = (await hint.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect((await new AxeBuilder({ page }).include('[role="tooltip"]').analyze()).violations).toEqual(
    [],
  );
  await page.screenshot({ path: testInfo.outputPath('mobile-tooltip.png') });
});

test('theme label hints describe the focused radio and do not swallow existing help', async ({
  page,
}) => {
  await page.goto('/pdf/rotate/');
  const radio = page.locator('.theme-switch input[value="dark"]');
  await expect(radio).toBeEnabled();
  await radio.evaluate((input) => input.setAttribute('aria-describedby', 'existing-help'));
  await radio.focus();
  const tooltip = page.getByRole('tooltip');
  await expect(tooltip).toHaveText('Dark theme');
  await expect(radio).toHaveAttribute(
    'aria-describedby',
    `existing-help ${await tooltip.getAttribute('id')}`,
  );
  await page.keyboard.press('Escape');
  await expect(radio).toHaveAttribute('aria-describedby', 'existing-help');
});
