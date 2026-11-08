import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// The local test server has no functions, so the endpoint is stubbed. The real one is unit tested.
test('feedback form sends only what the visitor typed and confirms it', async ({ page }) => {
  const sent: Array<{ url: string; body: unknown }> = [];
  await page.route('**/api/feedback/', async (route) => {
    sent.push({ url: route.request().url(), body: route.request().postDataJSON() });
    await route.fulfill({ json: { message: 'Thanks, your feedback was sent.' } });
  });
  await page.goto('/contact/');
  await expect(page.getByText('ayushhoff', { exact: false })).toHaveCount(0);
  const button = page.getByRole('button', { name: 'Send feedback' });
  await expect(button).toBeDisabled();
  await page.getByLabel('Report a bug').check();
  await page.getByLabel('Your feedback').fill('Merge stops at file three.');
  await page.getByLabel('Email for a reply (optional)').fill('visitor@example.com');
  await button.click();
  await expect(page.locator('.feedback-form [role=status]')).toHaveText(
    'Thanks, your feedback was sent.',
  );
  expect(sent).toHaveLength(1);
  expect(new URL(sent[0]!.url).pathname).toBe('/api/feedback/');
  expect(sent[0]!.body).toEqual({
    kind: 'problem',
    message: 'Merge stops at file three.',
    email: 'visitor@example.com',
    website: '',
    page: '/contact/',
  });
  await expect(page.getByLabel('Your feedback')).toHaveValue('');
  expect((await new AxeBuilder({ page }).include('.feedback-form').analyze()).violations).toEqual(
    [],
  );
});

test('a failed send keeps the message and explains why', async ({ page }) => {
  await page.route('**/api/feedback/', (route) =>
    route.fulfill({
      status: 502,
      json: { message: 'Sending failed. Try again in a little while.' },
    }),
  );
  await page.goto('/contact/');
  await page.getByLabel('Your feedback').fill('Please add a PDF to Word tool.');
  await page.getByRole('button', { name: 'Send feedback' }).click();
  await expect(page.locator('.feedback-form [role=status]')).toHaveText(
    'Sending failed. Try again in a little while.',
  );
  await expect(page.getByLabel('Your feedback')).toHaveValue('Please add a PDF to Word tool.');
});

test('the header feedback button opens a quick form on any page', async ({ page }) => {
  const sent: unknown[] = [];
  await page.route('**/api/feedback/', async (route) => {
    sent.push(route.request().postDataJSON());
    await route.fulfill({ json: { message: 'Thanks, your feedback was sent.' } });
  });
  for (const viewport of [
    { width: 1280, height: 900 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/pdf/merge/');
    await page.getByRole('button', { name: 'Feedback', exact: true }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Send feedback' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Your feedback')).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await dialog.getByLabel('Suggest a tool').check();
    await dialog.getByLabel('Your feedback').fill('Please add a PDF to Word tool.');
    await dialog.getByRole('button', { name: 'Send feedback' }).click();
    await expect(dialog.locator('[role=status]')).toHaveText('Thanks, your feedback was sent.');
    expect(
      (await new AxeBuilder({ page }).include('.feedback-dialog').analyze()).violations,
    ).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  }
  expect(sent).toHaveLength(2);
  expect(sent[0]).toMatchObject({ kind: 'idea', page: '/pdf/merge/' });
});
