import { defineConfig } from 'vitest/config';

/**
 * Coverage of the unit and the integration suites together (`pnpm test:cov`),
 * each run with its own config. CI fails below 95 % (85 % of branches),
 * just under today's figures, so coverage can't quietly slide. Needs what
 * the integration suite needs: the database (DATABASE_URL) and, for the
 * cache tests, Redis.
 */
export default defineConfig({
  test: {
    projects: [
      { extends: './vitest.config.ts', test: { name: 'unit' } },
      { extends: './vitest.config.e2e.ts', test: { name: 'integration' } },
    ],
    coverage: {
      enabled: true,
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: [
        'src/generated/**',
        'src/**/*.spec.ts',
        // Start-up wiring, run by `node dist/main.js`, not by the tests.
        'src/main.ts',
        'src/openapi-export.ts',
      ],
      reporter: ['text-summary', 'html', 'json-summary'],
      thresholds: { lines: 95, statements: 95, functions: 95, branches: 85 },
    },
  },
});
