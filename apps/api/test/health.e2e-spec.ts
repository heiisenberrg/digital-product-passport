import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { createTestApp } from './support/create-test-app.js';

/**
 * Boots the real app (real config, real Prisma, real Postgres) and calls it over HTTP.
 * Needs the database running: `docker compose up -d postgres`.
 */
describe('GET /health (e2e)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns 200 and database "up" when Postgres is reachable', async () => {
    await request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect((response) => {
        expect(response.body).toEqual({
          status: 'ok',
          database: 'up',
          databaseLatencyMs: expect.any(Number),
          // The e2e suite runs without Redis (vitest.config.e2e.ts).
          cache: 'off',
          cacheLatencyMs: null,
        });
      });
  });
});
