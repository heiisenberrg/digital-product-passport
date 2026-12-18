import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { Env } from '../src/config/env.schema.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/create-test-app.js';
import { bearerFor, createOrganization } from './support/fixtures.js';

/** A real 1×1 PNG. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
const MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';
/** Chrome on Windows 10 and on Windows 11 alike. */
const WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

/** A documentation address (RFC 5737) per test, so each has its own limit. */
let lastHost = 0;
const nextIp = () => `203.0.113.${++lastHost}`;

describe('Tracking (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let publicBaseUrl: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    publicBaseUrl = app
      .get(ConfigService<Env, true>)
      .get('PUBLIC_BASE_URL', { infer: true });
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  /** A published product of a fresh organization. */
  async function published() {
    const organization = await createOrganization(prisma);
    const admin = await bearerFor(app, prisma, organization.id, 'ADMIN');
    const category = await prisma.category.create({
      data: { organizationId: organization.id, name: 'Apparel' },
    });
    const created = await http()
      .post('/products')
      .set(admin)
      .send({
        name: 'Arctic Trail Shell Jacket',
        sku: 'NVK-JKT-2041',
        serialNumber: 'NV2041-00087',
        categoryId: category.id,
        description: 'A 3-layer waterproof shell.',
        productionDate: '2026-09-14',
        originCountryCode: 'PT',
      })
      .expect(201);
    const productId = (created.body as { id: string }).id;
    await http()
      .post(`/products/${productId}/images`)
      .set(admin)
      .field('kind', 'cover')
      .attach('file', PNG, { filename: 'front.png', contentType: 'image/png' })
      .expect(201);
    await http()
      .put(`/products/${productId}/sustainability`)
      .set(admin)
      .send({
        carbonFootprintKgCo2e: 14.2,
        waterConsumptionLiters: 86,
        recycledContentPct: 76,
        repairabilityScore: 8.4,
        isRecyclable: true,
      })
      .expect(200);
    const publishedPassport = await http()
      .post(`/products/${productId}/publish`)
      .set(admin)
      .expect(200);
    const { publicId } = publishedPassport.body as { publicId: string };
    return { organizationId: organization.id, admin, productId, publicId };
  }

  const scan = (publicId: string, ip = nextIp()) =>
    http().get(`/q/${publicId}`).set('X-Forwarded-For', ip);

  const view = (publicId: string, ip = nextIp()) =>
    http().post(`/passport/${publicId}/views`).set('X-Forwarded-For', ip);

  const eventsOf = (publicId: string) =>
    prisma.scanEvent.findMany({
      where: { passport: { publicId } },
      orderBy: { occurredAt: 'asc' },
    });

  describe('GET /q/:publicId', () => {
    it('counts the scan and forwards to the passport page', async () => {
      const { organizationId, publicId } = await published();

      const response = await scan(publicId, '151.1.1.1')
        .set('User-Agent', IPHONE)
        .set('Accept-Language', 'en-GB,en;q=0.9')
        .expect(302);
      expect(response.headers['location']).toBe(
        `${publicBaseUrl}/passport/${publicId}?src=qr`,
      );
      expect(response.headers['cache-control']).toBe('no-store');

      const events = await eventsOf(publicId);
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        organizationId,
        source: 'QR',
        ipAddress: '151.1.1.1',
        userAgent: IPHONE,
        browser: 'Mobile Safari',
        browserVersion: '18',
        os: 'iOS',
        osVersion: '18.2',
        deviceType: 'MOBILE',
        language: 'en-GB',
        countryCode: 'IT',
      });
    });

    it('places a visitor without a language region by their address', async () => {
      const { publicId } = await published();
      await scan(publicId, '8.8.8.8').expect(302);
      await scan(publicId, '8.8.8.8').expect(302);

      const events = await eventsOf(publicId);
      expect(events).toHaveLength(2);
      const [first, second] = events;
      expect(first.language).toBeNull();
      expect(first.countryCode).toBe('US');
      // The same address always lands in the same country.
      expect(second.countryCode).toBe(first.countryCode);
    });

    it('keeps counting a withdrawn passport’s scans: the code is still printed', async () => {
      const { admin, productId, publicId } = await published();
      await http().delete(`/products/${productId}`).set(admin).expect(204);

      await scan(publicId).expect(302);
      expect(await eventsOf(publicId)).toHaveLength(1);
    });

    it('forwards an unknown passport’s scan without counting it', async () => {
      const unknown = randomUUID();
      const response = await scan(unknown).expect(302);
      expect(response.headers['location']).toBe(
        `${publicBaseUrl}/passport/${unknown}?src=qr`,
      );
      expect(await eventsOf(unknown)).toHaveLength(0);

      await scan('not-a-passport').expect(400);
    });
  });

  describe('POST /passport/:publicId/views', () => {
    it('counts a direct visit', async () => {
      const { publicId } = await published();

      await view(publicId)
        .set('User-Agent', MAC)
        .set('Sec-Fetch-Site', 'same-origin')
        .set('Origin', 'http://localhost:3000')
        .expect(204);

      const [event] = await eventsOf(publicId);
      expect(event).toMatchObject({
        source: 'DIRECT',
        browser: 'Safari',
        os: 'macOS',
        deviceType: 'DESKTOP',
      });
    });

    it('tells Windows 11 by the Client Hints the page asked for', async () => {
      const { publicId } = await published();

      // The scan comes first and carries no hint: Windows 10, as the agent says.
      await scan(publicId).set('User-Agent', WINDOWS).expect(302);
      await view(publicId)
        .set('User-Agent', WINDOWS)
        .set('Sec-CH-UA-Platform', '"Windows"')
        .set('Sec-CH-UA-Platform-Version', '"15.0.0"')
        .expect(204);

      const [scanned, viewed] = await eventsOf(publicId);
      expect(scanned).toMatchObject({ os: 'Windows', osVersion: '10' });
      expect(viewed).toMatchObject({ os: 'Windows', osVersion: '11' });
    });

    it('records no country for an address that isn’t public', async () => {
      const { publicId } = await published();
      await http().post(`/passport/${publicId}/views`).expect(204);

      const [event] = await eventsOf(publicId);
      expect(event.countryCode).toBeNull();
    });

    it('refuses an unknown or withdrawn passport, and a bad id', async () => {
      const { admin, productId, publicId } = await published();
      await view(randomUUID()).expect(404);
      await view('not-a-passport').expect(400);

      await http().delete(`/products/${productId}`).set(admin).expect(204);
      const gone = await view(publicId).expect(410);
      expect((gone.body as { detail: string }).detail).toBe(
        'This passport was withdrawn.',
      );
      expect(await eventsOf(publicId)).toHaveLength(0);
    });

    it('refuses a visit reported by another site', async () => {
      const { publicId } = await published();
      await view(publicId)
        .set('Sec-Fetch-Site', 'cross-site')
        .set('Origin', 'https://evil.example')
        .expect(403);
      expect(await eventsOf(publicId)).toHaveLength(0);
    });
  });

  it('shows the total views, scans and visits, in the product and passport lists', async () => {
    const { admin, productId, publicId } = await published();
    await scan(publicId).expect(302);
    await scan(publicId).expect(302);
    await view(publicId).expect(204);

    const products = await http().get('/products').set(admin).expect(200);
    const [summary] = (products.body as { data: { views: number }[] }).data;
    expect(summary.views).toBe(3);

    const product = await http()
      .get(`/products/${productId}`)
      .set(admin)
      .expect(200);
    expect((product.body as { views: number }).views).toBe(3);

    const passports = await http().get('/passports').set(admin).expect(200);
    const [item] = (passports.body as { data: { views: number }[] }).data;
    expect(item.views).toBe(3);
  });

  it('counts 60 tracking requests a minute per address; past that a scan still forwards, uncounted, and a visit answers 429', async () => {
    const { publicId } = await published();
    const ip = nextIp();
    // Scans and visits share the one limit.
    for (let request = 0; request < 30; request++) {
      await scan(publicId, ip).expect(302);
      await view(publicId, ip).expect(204);
    }

    // The person scanning still gets the passport.
    const scanned = await scan(publicId, ip).expect(302);
    expect(scanned.headers['location']).toBe(
      `${publicBaseUrl}/passport/${publicId}?src=qr`,
    );
    const limited = await view(publicId, ip).expect(429);
    expect(limited.body).toMatchObject({
      status: 429,
      detail: 'Too many requests. Try again in a minute.',
    });
    expect(await eventsOf(publicId)).toHaveLength(60);

    // Another visitor is not affected.
    await scan(publicId).expect(302);
    expect(await eventsOf(publicId)).toHaveLength(61);
  });
});
