import { execFileSync } from 'node:child_process';
import { config as loadEnv } from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { databaseName, testDatabaseUrl } from './test-database.js';

/**
 * Runs once before the e2e suite: creates the test database if it doesn't exist yet,
 * then applies every migration to it (`prisma migrate deploy` only applies what's
 * missing, so a second run is quick).
 */
export default async function setup(): Promise<void> {
  loadEnv({ quiet: true });
  const baseUrl = process.env['DATABASE_URL'];
  if (!baseUrl) throw new Error('DATABASE_URL is not set (apps/api/.env).');
  const testUrl = testDatabaseUrl(baseUrl);
  const name = databaseName(testUrl);

  const admin = new PrismaClient({
    adapter: new PrismaPg({ connectionString: baseUrl }),
  });
  try {
    const [row] = await admin.$queryRaw<{ found: boolean }[]>`
      SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = ${name}) AS found`;
    if (!row?.found) {
      // A name can't be a query parameter; testDatabaseUrl() allows [A-Za-z0-9_] only.
      await admin.$executeRawUnsafe(`CREATE DATABASE "${name}"`);
    }
  } finally {
    await admin.$disconnect();
  }

  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: testUrl },
    stdio: 'pipe',
  });
}
