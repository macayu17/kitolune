import { expect, test } from '@playwright/test';
import { watchNetwork } from './support';

test('stopwatch, timer and Pomodoro run on the device clock', async ({ page, context }) => {
  const network = await watchNetwork(context);
  await page.goto('/utilities/stopwatch/');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Lap', exact: true }).click();
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.getByRole('timer')).not.toHaveText('00:00.00');
  await expect(page.locator('.clock-laps li')).toHaveCount(1);

  await page.goto('/utilities/timer/');
  await page.getByLabel('Minutes').fill('0.02');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page).toHaveTitle(/^00:0\d · /);
  await expect(page.getByRole('status')).toHaveText('Time is up.', { timeout: 5000 });

  await page.goto('/utilities/pomodoro-timer/');
  await page.getByLabel('Focus minutes').fill('0.02');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByText('Round 1 · Break')).toBeVisible({ timeout: 5000 });
  expect(network.external).toEqual([]);
  expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
});

test('world clock, date countdown and metronome work without a time service', async ({
  page,
  context,
}) => {
  const network = await watchNetwork(context);
  await page.goto('/utilities/world-clock/');
  await expect(page.locator('.clock-zones li', { hasText: 'Asia/Tokyo' })).toContainText('GMT+9');
  await page.getByLabel('Add a time zone').fill('Europe/Paris');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.locator('.clock-zones li', { hasText: 'Europe/Paris' })).toBeVisible();
  await page.getByLabel('Add a time zone').fill('Mars/Base');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText('Use a time zone name')).toBeVisible();

  await page.goto('/utilities/countdown-timer/');
  await page.getByLabel('Date and time').fill('2000-01-01T00:00');
  await expect(page.getByRole('status')).toContainText('Time since');

  await page.goto('/utilities/metronome/');
  await page.getByLabel('Tempo (BPM, 20–300)').fill('240');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.locator('.clock-face')).toContainText('●');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  expect(network.external).toEqual([]);
  expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
});
