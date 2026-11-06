import { expect, test } from '@playwright/test';

test('a theme choice is saved before its transition callback runs', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await expect(page.getByRole('radio', { name: 'dark', exact: true })).toBeEnabled();
  await page.evaluate(() =>
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      value: () => ({
        ready: Promise.resolve(),
        finished: new Promise(() => {}),
        skipTransition() {},
      }),
    }),
  );
  await page.locator('.theme-switch label[data-tooltip="Dark theme"]').click();
  expect(await page.evaluate(() => localStorage.getItem('kitolune.theme'))).toBe('dark');
  await page.goto('/business/profit-margin/');
  await expect(page.getByRole('radio', { name: 'dark', exact: true })).toBeChecked();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('a synchronous saved theme wins over an older IndexedDB preference', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('radio', { name: 'dark', exact: true })).toBeEnabled();
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('kitolune', 1);
        request.onsuccess = () => {
          const db = request.result;
          const transaction = db.transaction('preferences', 'readwrite');
          transaction.objectStore('preferences').put({ version: 1, theme: 'light' }, 'settings');
          transaction.oncomplete = () => {
            db.close();
            localStorage.setItem('kitolune.theme', 'dark');
            resolve();
          };
          transaction.onerror = () => reject(new Error('Preference fixture failed'));
        };
      }),
  );
  await page.reload();
  await expect(page.getByRole('radio', { name: 'dark', exact: true })).toBeChecked();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Search tools', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('the palette stays consistent across explicit and system themes after reload', async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/utilities/length-converter/');
    for (const theme of ['light', 'dark', 'system']) {
      await page
        .locator(`.theme-switch label[data-tooltip="${theme[0]!.toUpperCase() + theme.slice(1)} theme"]`)
        .click();
      await expect(page.getByRole('radio', { name: theme, exact: true })).toBeChecked();
      await page.reload();
      await expect(page.getByRole('radio', { name: theme, exact: true })).toBeChecked();
      await expect
        .poll(() => page.locator('html').getAttribute('data-theme'))
        .toBe(theme === 'system' ? null : theme);
      const expected = theme === 'system' ? scheme : theme;
      const state = await page.evaluate(() => {
        const root = getComputedStyle(document.documentElement);
        const body = getComputedStyle(document.body);
        const panel = getComputedStyle(document.querySelector('.tool-panel')!);
        return {
          rootScheme: root.colorScheme,
          bodyScheme: body.colorScheme,
          rootSurface: root.getPropertyValue('--surface'),
          bodySurface: body.getPropertyValue('--surface'),
          panelSurface: panel.getPropertyValue('--surface'),
        };
      });
      expect(state.rootScheme).toBe(expected);
      expect(state.bodyScheme).toBe(expected);
      expect(state.bodySurface).toBe(state.rootSurface);
      expect(state.panelSurface).toBe(state.rootSurface);
    }
  }
});
