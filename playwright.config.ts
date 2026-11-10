import { defineConfig, devices } from '@playwright/test';

delete process.env.NO_COLOR;

export default defineConfig({
  testDir: './e2e',
  timeout: 120_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4183',
    trace: 'retain-on-failure',
    // Analytics are off and the notice is marked seen, so unrelated tests see no counter requests
    // and nothing covers their controls. analytics-consent.spec.ts starts fresh to test both.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: 'http://127.0.0.1:4183',
          localStorage: [
            { name: 'kitolune-analytics-notice-seen', value: '1' },
            { name: 'kitolune-analytics-consent', value: 'denied' },
          ],
        },
      ],
    },
  },
  webServer: {
    command: 'pnpm exec wrangler dev --ip 127.0.0.1 --port 4183 --log-level error',
    url: 'http://127.0.0.1:4183/',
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
