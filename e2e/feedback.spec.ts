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
  await page.getByLabel('Something is broken').check();
  await page.getByLabel('Your feedback').fill('Merge stops at file three.');
  await page.getByLabel('Your email, if you want a reply (optional)').fill('visitor@example.com');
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
