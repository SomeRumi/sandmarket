import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false, // marketplace tests can be order-dependent
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : 2,
  reporter: [['html', { outputFolder: 'playwright-report' }], ['list']],

  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],

  // Start both servers for e2e tests
  webServer: process.env.CI
    ? undefined
    : [
        {
          command: 'pnpm --filter @sandmarket/api dev',
          port: 3001,
          reuseExistingServer: true,
          timeout: 30000,
          env: { NODE_ENV: 'test' },
        },
        {
          command: 'pnpm --filter @sandmarket/web dev',
          port: 3000,
          reuseExistingServer: true,
          timeout: 30000,
        },
      ],
});
