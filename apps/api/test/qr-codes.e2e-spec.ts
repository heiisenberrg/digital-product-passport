import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/create-test-app.js';
import {
  bearerFor,
  createOrganization,
  testClientAddress,
} from './support/fixtures.js';

type Headers = { Authorization: string };

/** A real 1×1 PNG. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

describe('QR codes (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  /** A draft product of a fresh organization, with everything publishing needs. */
  async function readyProduct() {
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
        sku: 'NVK-JKT 2041/B',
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
    return { organizationId: organization.id, admin, productId };
  }

  async function published() {
    const product = await readyProduct();
    const response = await http()
      .post(`/products/${product.productId}/publish`)
      .set(product.admin)
      .expect(200);
    return {
      ...product,
      publicId: (response.body as { publicId: string }).publicId,
    };
  }

  const qr = (headers: Headers, productId: string, query = '') =>
    http().get(`/products/${productId}/qr${query}`).set(headers).buffer(true);

  describe('GET /products/:id/qr', () => {
    it('is refused until the first publish', async () => {
      const { admin, productId } = await readyProduct();
      const response = await qr(admin, productId).expect(409);
      expect((response.body as { detail: string }).detail).toBe(
        'Publish the product first: its QR code is created on first publish.',
      );
    });

    it('draws the passport’s code as an SVG to show, the same every time', async () => {
      const { admin, productId } = await published();

      const first = await qr(admin, productId).expect(200);
      const second = await qr(admin, productId).expect(200);
      expect(first.headers['content-type']).toContain('image/svg+xml');
      expect(first.headers['content-disposition']).toBe('inline');
      expect(first.headers['cache-control']).toBe('private, max-age=3600');
      expect(String(first.body)).toMatch(/^<svg/);
      expect(second.body).toEqual(first.body);
    });

    it('downloads a PNG named after the SKU', async () => {
      const { admin, productId } = await published();

      const response = await qr(
        admin,
        productId,
        '?format=png&download=true',
      ).expect(200);
      expect(response.headers['content-type']).toBe('image/png');
      expect(response.headers['content-disposition']).toBe(
        'attachment; filename="NVK-JKT-2041-B-qr.png"',
      );
      const png = response.body as Buffer;
      expect(png.readUInt32BE(16)).toBe(1024);
    });

    it('checks the query, the session and the organization', async () => {
      const { admin, productId } = await published();
      await qr(admin, productId, '?format=gif').expect(400);
      await qr(admin, productId, '?download=maybe').expect(400);
      await http().get(`/products/${productId}/qr`).expect(401);

      const other = await createOrganization(prisma);
      const outsider = await bearerFor(app, prisma, other.id, 'ADMIN');
      await qr(outsider, productId).expect(404);
      await qr(admin, randomUUID()).expect(404);
    });

    it('stays for a deleted product’s withdrawn passport', async () => {
      const { admin, productId } = await published();
      const before = await qr(admin, productId).expect(200);
      await http().delete(`/products/${productId}`).set(admin).expect(204);

      const after = await qr(admin, productId).expect(200);
      expect(after.body).toEqual(before.body);
    });

    it('is not found for a deleted product that was never published', async () => {
      const { admin, productId } = await readyProduct();
      await http().delete(`/products/${productId}`).set(admin).expect(204);
      await qr(admin, productId).expect(404);
    });
  });

  describe('the passport page’s code', () => {
    it('is public, and its address is in the passport record', async () => {
      const { admin, productId, publicId } = await published();

      const page = await http().get(`/passport/${publicId}`).expect(200);
      const record = (page.body as { passport: { qrCode: string } }).passport;
      expect(record.qrCode).toBe(`/passport/${publicId}/qr`);
      const code = await http().get(record.qrCode).buffer(true).expect(200);
      expect(code.headers['content-type']).toContain('image/svg+xml');
      expect(code.headers['cache-control']).toBe('public, max-age=300');

      // A PNG of the same code, for the passport's PDF.
      const png = await http()
        .get(`${record.qrCode}?format=png`)
        .buffer(true)
        .expect(200);
      expect(png.headers['content-type']).toBe('image/png');
      expect(png.headers['content-disposition']).toBe('inline');
      expect((png.body as Buffer).readUInt32BE(16)).toBe(1024);
      await http().get(`${record.qrCode}?format=gif`).expect(400);

      // The editor's Preview reads it from the signed-in route.
      const preview = await http()
        .get(`/products/${productId}/preview`)
        .set(admin)
        .expect(200);
      expect(
        (preview.body as { passport: { qrCode: string } }).passport.qrCode,
      ).toBe(`/products/${productId}/qr`);
    });

    it('allows 120 a minute per address, then answers 429', async () => {
      const { publicId } = await published();
      const code = (address: string) =>
        http().get(`/passport/${publicId}/qr`).set('X-Forwarded-For', address);
      const visitor = testClientAddress();
      for (let request = 0; request < 120; request++) {
        await code(visitor).expect(200);
      }

      const limited = await code(visitor).expect(429);
      expect(limited.body).toMatchObject({
        status: 429,
        detail: 'Too many requests. Try again in a minute.',
      });
      // Another visitor is not affected.
      await code(testClientAddress()).expect(200);
    });

    it('is gone with the passport, and unknown for an unknown one', async () => {
      const { admin, productId, publicId } = await published();
      await http().delete(`/products/${productId}`).set(admin).expect(204);
      await http().get(`/passport/${publicId}/qr`).expect(410);
      await http().get(`/passport/${randomUUID()}/qr`).expect(404);
    });
  });
});
