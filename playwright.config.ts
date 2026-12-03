import { defineConfig, devices } from '@playwright/test';

delete process.env.NO_COLOR;

const previewOrigin = process.env.KITOLUNE_TEST_ORIGIN;
const baseURL = new URL(previewOrigin ?? 'http://127.0.0.1:4183').origin;

export default defineConfig({
  testDir: './e2e',
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    // Analytics are off and the notice is marked seen, so unrelated tests see no counter requests
    // and nothing covers their controls. analytics-consent.spec.ts starts fresh to test both.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: baseURL,
          localStorage: [
            { name: 'kitolune-analytics-notice-seen', value: '1' },
            { name: 'kitolune-analytics-consent', value: 'denied' },
          ],
        },
      ],
    },
  },
  // A supplied origin points to a running static preview of this checkout.
  webServer: previewOrigin
    ? undefined
    : {
        command: 'pnpm exec wrangler dev --ip 127.0.0.1 --port 4183 --log-level error',
        url: baseURL,
        reuseExistingServer: false,
        timeout: 120_000,
        env: { WRANGLER_SEND_METRICS: 'false' },
      },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'edge', use: { ...devices['Desktop Edge'], channel: 'msedge' } },
  ],
});
