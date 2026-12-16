import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { config as loadEnv } from 'dotenv';
import { defineConfig } from 'vitest/config';
import { testDatabaseUrl } from './test/support/test-database.js';

// The e2e tests run the real app against their own database (DATABASE_URL + "_test"),
// created and migrated by the global setup. The app's ConfigModule prefers these
// process variables over apps/api/.env.
loadEnv({ quiet: true });
const databaseUrl = process.env['DATABASE_URL'];
if (!databaseUrl) throw new Error('DATABASE_URL is not set (apps/api/.env).');

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    globalSetup: ['./test/support/e2e-global-setup.ts'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl(databaseUrl),
      // Uploads go to a scratch folder, never into apps/api/uploads.
      UPLOADS_DIR: join(tmpdir(), 'dpp-e2e-uploads'),
      // No cache: the tests change data behind the API's back (fixtures), and
      // must read it at once. cache.e2e-spec.ts boots its own app on Redis.
      REDIS_URL: '',
    },
    // One file at a time: the files share the database, and the refresh-token contract
    // suite runs on a clock set in 2023. Another file's real-time sign-in would delete
    // its token families as long expired (the store's cleanup) in the middle of a case.
    fileParallelism: false,
  },
});
