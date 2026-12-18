import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import {
  bearerFor,
  createOrganization,
  createUser,
} from './support/fixtures.js';

/**
 * The cache and the rate limits on a real Redis: REDIS_TEST_URL, or database
 * 15 of a Redis on this machine (`docker compose up -d redis`). The rest of
 * the e2e suite runs without Redis.
 */
const REDIS_TEST_URL =
  process.env['REDIS_TEST_URL'] ?? 'redis://localhost:6379/15';

/** A real 1×1 PNG. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

/**
 * Boots the app with REDIS_URL set to `url`, with its PrismaService. The
 * configuration is read when the app's modules load, so each boot loads them
 * afresh (and with them its own PrismaService class).
 */
async function bootWith(
  url: string,
): Promise<{ app: NestExpressApplication; prisma: PrismaService }> {
  vi.stubEnv('REDIS_URL', url);
  vi.resetModules();
  const { createTestApp } = await import('./support/create-test-app.js');
  const { PrismaService: Prisma } =
    await import('../src/prisma/prisma.service.js');
  const app = await createTestApp();
  vi.unstubAllEnvs();
  return { app, prisma: app.get(Prisma) };
}

/** Waits until the app's Redis connection answers (it connects in the background). */
async function cacheUp(app: NestExpressApplication): Promise<void> {
  for (let attempt = 0; attempt < 50; attempt++) {
    const health = await request(app.getHttpServer()).get('/health');
    if ((health.body as { cache: string }).cache === 'up') return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Redis at ${REDIS_TEST_URL} didn't answer.`);
}

describe('Cache and rate limits on Redis (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await bootWith(REDIS_TEST_URL));
    await cacheUp(app);
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  async function organization() {
    const created = await createOrganization(prisma);
    const admin = await bearerFor(app, prisma, created.id, 'ADMIN');
    const category = await prisma.category.create({
      data: { organizationId: created.id, name: 'Apparel' },
    });
    return { id: created.id, admin, categoryId: category.id };
  }

  type Org = Awaited<ReturnType<typeof organization>>;

  async function draft(org: Org, sku: string): Promise<string> {
    const created = await http()
      .post('/products')
      .set(org.admin)
      .send({
        name: `Shell ${sku}`,
        sku,
        serialNumber: `${sku}-001`,
        categoryId: org.categoryId,
        description: 'A 3-layer waterproof shell.',
        productionDate: '2026-09-14',
        originCountryCode: 'PT',
      })
      .expect(201);
    return (created.body as { id: string }).id;
  }

  async function published(org: Org, sku: string) {
    const productId = await draft(org, sku);
    await http()
      .post(`/products/${productId}/images`)
      .set(org.admin)
      .field('kind', 'cover')
      .attach('file', PNG, { filename: 'front.png', contentType: 'image/png' })
      .expect(201);
    await http()
      .put(`/products/${productId}/sustainability`)
      .set(org.admin)
      .send({
        carbonFootprintKgCo2e: 14.2,
        waterConsumptionLiters: 86,
        recycledContentPct: 76,
        repairabilityScore: 8.4,
        isRecyclable: true,
      })
      .expect(200);
    const response = await http()
      .post(`/products/${productId}/publish`)
      .set(org.admin)
      .expect(200);
    return {
      productId,
      publicId: (response.body as { publicId: string }).publicId,
    };
  }

  it('reports the cache in the health check', async () => {
    const response = await http().get('/health').expect(200);
    expect(response.body).toMatchObject({
      status: 'ok',
      cache: 'up',
      cacheLatencyMs: expect.any(Number),
    });
  });

  it('serves the dashboard from the cache until the organization changes something', async () => {
    const org = await organization();
    const productId = await draft(org, 'NVK-C-1');
    // A draft without sustainability figures is listed under Needs attention.
    const drafts = async () =>
      (
        (await http().get('/dashboard').set(org.admin).expect(200)).body as {
          attention: { draftsMissingSustainability: { name: string }[] };
        }
      ).attention.draftsMissingSustainability.map((draft) => draft.name);

    expect(await drafts()).toEqual(['Shell NVK-C-1']);
    // Renamed behind the API's back: the cached answer doesn't see it.
    await prisma.product.update({
      where: { id: productId },
      data: { name: 'Renamed in SQL' },
    });
    expect(await drafts()).toEqual(['Shell NVK-C-1']);

    // A change through the API makes the organization's entries stale at once.
    await draft(org, 'NVK-C-2');
    expect((await drafts()).sort()).toEqual([
      'Renamed in SQL',
      'Shell NVK-C-2',
    ]);
  });

  it('keeps a public passport until its organization changes something, publishing included', async () => {
    const org = await organization();
    const { productId, publicId } = await published(org, 'NVK-C-10');
    const verified = async () =>
      (
        (await http().get(`/passport/${publicId}`).expect(200)).body as {
          passport: { verification: { verified: boolean } };
        }
      ).passport.verification.verified;

    // The first view learns the organization; the second keeps the page
    // under the revision it read first.
    expect(await verified()).toBe(true);
    expect(await verified()).toBe(true);
    // Tampered with in the database: the cached page still says verified…
    await prisma.passportVersion.updateMany({
      where: { passport: { publicId } },
      data: { contentHash: '0'.repeat(64) },
    });
    expect(await verified()).toBe(true);
    // …until anything changes in the organization, then it is read again.
    await http()
      .patch(`/products/${productId}`)
      .set(org.admin)
      .send({ name: 'Renamed shell' })
      .expect(200);
    expect(await verified()).toBe(false);

    await http()
      .post(`/products/${productId}/unpublish`)
      .set(org.admin)
      .expect(200);
    await http().get(`/passport/${publicId}`).expect(410);

    await http()
      .post(`/products/${productId}/publish`)
      .set(org.admin)
      .expect(200);
    const back = await http().get(`/passport/${publicId}`).expect(200);
    expect(back.body).toMatchObject({ passport: { version: 2 } });
  });

  it('says in X-Cache whether the cache answered a passport', async () => {
    const org = await organization();
    const { publicId } = await published(org, 'NVK-C-20');

    const first = await http().get(`/passport/${publicId}`).expect(200);
    const second = await http().get(`/passport/${publicId}`).expect(200);
    const third = await http().get(`/passport/${publicId}`).expect(200);

    // The first view doesn't know the organization yet, so what it read is
    // never served; from the second on, the revision is read first.
    expect(first.headers['x-cache']).toBe('miss');
    expect(second.headers['x-cache']).toBe('miss');
    expect(third.headers['x-cache']).toBe('hit');
  });

  it('keeps one count of sign-in attempts for every API instance', async () => {
    const { app: other } = await bootWith(REDIS_TEST_URL);
    try {
      await cacheUp(other);
      const org = await createOrganization(prisma);
      const user = await createUser(prisma, org.id);
      const attempt = (instance: NestExpressApplication) =>
        request(instance.getHttpServer())
          .post('/auth/login')
          .send({ email: user.email, password: 'not the password' });

      // 5 a minute: 3 here and 2 there use them up between them.
      for (const instance of [app, app, app, other, other]) {
        await attempt(instance).expect(401);
      }
      await attempt(other).expect(429);
      await attempt(app).expect(429);
    } finally {
      await other.close();
    }
  });

  it('works without Redis when it is unreachable: no cache, limits in memory', async () => {
    // Nothing listens on port 1.
    const { app: offline, prisma: offlinePrisma } = await bootWith(
      'redis://127.0.0.1:1',
    );
    try {
      const health = await request(offline.getHttpServer())
        .get('/health')
        .expect(200);
      expect(health.body).toMatchObject({
        status: 'ok',
        database: 'up',
        cache: 'down',
        cacheLatencyMs: null,
      });

      const org = await createOrganization(offlinePrisma);
      const admin = await bearerFor(offline, offlinePrisma, org.id, 'ADMIN');
      await request(offline.getHttpServer())
        .get('/dashboard')
        .set(admin)
        .expect(200);
    } finally {
      await offline.close();
    }
  });
});
