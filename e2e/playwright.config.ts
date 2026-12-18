import { defineConfig, devices } from '@playwright/test';

/**
 * The whole stack in a browser: the web app and the API, on a seeded
 * database (`docker compose up`, or CI's services). Nothing is started here.
 *
 *   E2E_BASE_URL        the web app (default http://localhost:3000)
 *   E2E_ADMIN_EMAIL     the seeded administrator (default admin@nordvik.io)
 *   E2E_ADMIN_PASSWORD  the administrator password (SEED_ADMIN_PASSWORD)
 */
const CI = Boolean(process.env['CI']);

export const ADMIN_STATE = '.auth/admin.json';

export default defineConfig({
  testDir: './tests',
  // One sign-in for the run, then the tests in order: they share one
  // database, and sign-in is rate limited.
  workers: 1,
  fullyParallel: false,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: CI
    ? [['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env['E2E_BASE_URL'] ?? 'http://localhost:3000',
    actionTimeout: 15_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'en-GB',
    timezoneId: 'Europe/Oslo',
    // No motion: pages are in their final state at once, for steady
    // assertions, axe checks and screenshots.
    reducedMotion: 'reduce',
  },
  projects: [
    { name: 'sign-in', testMatch: /sign-in\.setup\.ts/ },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], storageState: ADMIN_STATE },
      dependencies: ['sign-in'],
    },
  ],
});
