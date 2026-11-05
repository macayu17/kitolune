import { expect, test } from '@playwright/test';

test('search dialog stays within the viewport while all results remain keyboard reachable', async ({
  page,
}) => {
  for (const viewport of [
    { width: 1440, height: 800 },
    { width: 390, height: 600 },
    { width: 800, height: 360 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.getByRole('button', { name: 'Search tools', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Find a tool', exact: true });
    await expect(dialog).toBeVisible();
    const bounds = await dialog.boundingBox();
    expect(bounds!.y).toBeGreaterThanOrEqual(0);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height - 8);
    const region = dialog.getByRole('region', { name: 'Matching tools' });
    expect(await region.evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true);
    const last = region.getByRole('link').last();
    await last.focus();
    await expect(last).toBeInViewport();
    await expect(
      dialog.getByRole('textbox', { name: 'Search tools', exact: true }),
    ).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  }
});
