import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.KITOLUNE_E2E_PORT ?? 4173);
const origin = `http://127.0.0.1:${port}`;
process.env.KITOLUNE_E2E_ORIGIN = origin;

export default defineConfig({
  testDir: './e2e',
  timeout: 120_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: origin,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `pnpm exec serve apps/web/out -l tcp://127.0.0.1:${port} -n`,
    url: `${origin}/`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
