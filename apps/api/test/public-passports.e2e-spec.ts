import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { dayIn } from '../src/common/dates.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/create-test-app.js';
import {
  bearerFor,
  createOrganization,
  testClientAddress,
} from './support/fixtures.js';

type Headers = { Authorization: string };
type Brief = { publicId: string; firstPublishedAt: string };
type Image = { url: string; altText: string | null };
type Passport = {
  preview: boolean;
  organization: { name: string; logo: Image | null };
  product: { name: string; description: string | null };
  coverImage: Image | null;
  gallery: Image[];
  passport: {
    publicId: string;
    status: string;
    version: number;
    createdOn: string;
    verification: { verified: boolean; contentHash: string } | null;
  };
};

/** A real 1×1 PNG, and a different one. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const OTHER_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

// Fourteen hours ahead of UTC: its calendar day differs from UTC's for much of the day.
const TIME_ZONE = 'Pacific/Kiritimati';

describe('Public passports (e2e)', () => {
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

  /** A published product (v1) of a fresh organization that has a logo. */
  async function published() {
    const organization = await createOrganization(prisma);
    await prisma.organization.update({
      where: { id: organization.id },
      data: { timezone: TIME_ZONE },
    });
    const admin = await bearerFor(app, prisma, organization.id, 'ADMIN');
    await http()
      .post('/organization/logo')
      .set(admin)
      .attach('file', PNG, { filename: 'logo.png', contentType: 'image/png' })
      .expect(200);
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
    await uploadImage(admin, productId, 'cover', PNG);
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
    const brief = (await publish(admin, productId)).body as Brief;
    return { admin, productId, publicId: brief.publicId, brief };
  }

  async function uploadImage(
    headers: Headers,
    productId: string,
    kind: 'cover' | 'gallery',
    file: Buffer,
  ): Promise<string> {
    const response = await http()
      .post(`/products/${productId}/images`)
      .set(headers)
      .field('kind', kind)
      .attach('file', file, {
        filename: `${kind}.png`,
        contentType: 'image/png',
      })
      .expect(201);
    return (response.body as { file: { id: string } }).file.id;
  }

  const publish = (headers: Headers, productId: string) =>
    http().post(`/products/${productId}/publish`).set(headers).expect(200);

  const view = (publicId: string) => http().get(`/passport/${publicId}`);

  const filePath = (publicId: string) =>
    new RegExp(`^/passport/${publicId}/files/[0-9a-f-]{36}$`);

  describe('GET /passport/:publicId', () => {
    it('shows anyone the live version, verified, with its files at public paths', async () => {
      const { publicId, brief } = await published();

      // No credentials.
      const response = await view(publicId).expect(200);
      const passport = response.body as Passport;
      const stored = await prisma.passportVersion.findFirstOrThrow({
        where: { passport: { publicId } },
        select: { contentHash: true },
      });
      expect(passport).toMatchObject({
        preview: false,
        organization: {
          name: 'Test Org',
          logo: { url: expect.stringMatching(filePath(publicId)) },
        },
        product: {
          name: 'Arctic Trail Shell Jacket',
          description: 'A 3-layer waterproof shell.',
        },
        coverImage: { url: expect.stringMatching(filePath(publicId)) },
        passport: {
          publicId,
          status: 'ACTIVE',
          version: 1,
          createdOn: dayIn(TIME_ZONE, new Date(brief.firstPublishedAt)),
          verification: { verified: true, contentHash: stored.contentHash },
        },
      });
    });

    it('keeps showing what was published until the next publish', async () => {
      const { admin, productId, publicId } = await published();
      await http()
        .patch(`/products/${productId}`)
        .set(admin)
        .send({ description: 'Now with a helmet-compatible hood.' })
        .expect(200);
      await uploadImage(admin, productId, 'gallery', OTHER_PNG);

      const before = (await view(publicId).expect(200)).body as Passport;
      expect(before.product.description).toBe('A 3-layer waterproof shell.');
      expect(before.gallery).toEqual([]);

      await publish(admin, productId);
      const after = (await view(publicId).expect(200)).body as Passport;
      expect(after.product.description).toBe(
        'Now with a helmet-compatible hood.',
      );
      expect(after.gallery).toHaveLength(1);
      expect(after.passport).toMatchObject({ publicId, version: 2 });
    });

    it('flags a version whose stored content no longer matches its hash', async () => {
      const { publicId } = await published();
      await prisma.$executeRaw`
        UPDATE passport_versions
        SET snapshot = jsonb_set(snapshot, '{product,name}', '"Tampered Jacket"')
        WHERE passport_id = (SELECT id FROM passports WHERE public_id = ${publicId}::uuid)`;

      const passport = (await view(publicId).expect(200)).body as Passport;
      expect(passport.product.name).toBe('Tampered Jacket');
      expect(passport.passport.verification).toMatchObject({
        verified: false,
      });
    });

    it('is gone once the product is deleted, still saying who withdrew it and when', async () => {
      const { admin, productId, publicId } = await published();
      await http().delete(`/products/${productId}`).set(admin).expect(204);
      const { withdrawnAt } = await prisma.passport.findUniqueOrThrow({
        where: { publicId },
        select: { withdrawnAt: true },
      });

      const response = await view(publicId).expect(410);
      expect(response.headers['content-type']).toContain(
        'application/problem+json',
      );
      expect(response.body).toMatchObject({
        type: 'urn:dpp:error:gone',
        status: 410,
        detail: 'This passport was withdrawn.',
        passport: {
          publicId,
          withdrawnOn: dayIn(TIME_ZONE, withdrawnAt ?? new Date(0)),
          organization: {
            name: 'Test Org',
            logo: {
              url: expect.stringMatching(filePath(publicId)),
              altText: 'Test Org',
            },
          },
        },
      });
    });

    it('is 404 for an unknown passport and 400 for a malformed id', async () => {
      const unknown = await view(randomUUID()).expect(404);
      expect((unknown.body as { detail: string }).detail).toBe(
        'Passport not found.',
      );
      await view('not-a-uuid').expect(400);
    });

    it('allows 300 a minute per address, then answers 429', async () => {
      const { publicId } = await published();
      const page = (address: string) =>
        view(publicId).set('X-Forwarded-For', address);
      const visitor = testClientAddress();
      for (let request = 0; request < 300; request++) {
        await page(visitor).expect(200);
      }

      const limited = await page(visitor).expect(429);
      expect(limited.body).toMatchObject({
        status: 429,
        detail: 'Too many requests. Try again in a minute.',
      });
      // Another visitor is not affected.
      await page(testClientAddress()).expect(200);
    });
  });

  describe('GET /passport/:publicId/files/:fileId', () => {
    it('serves the files the live version shows, to anyone', async () => {
      const { publicId } = await published();
      const passport = (await view(publicId).expect(200)).body as Passport;

      const cover = await http()
        .get(passport.coverImage?.url ?? '')
        .buffer(true)
        .expect(200);
      expect(cover.headers['content-type']).toBe('image/png');
      expect(cover.headers['cache-control']).toBe('public, max-age=300');
      expect(Buffer.compare(cover.body as Buffer, PNG)).toBe(0);
    });

    it('refuses files the live version doesn’t show', async () => {
      const { admin, productId, publicId } = await published();
      // A draft's new image isn't public until it is published.
      const draftFileId = await uploadImage(
        admin,
        productId,
        'gallery',
        OTHER_PNG,
      );

      await http()
        .get(`/passport/${publicId}/files/${draftFileId}`)
        .expect(404);
      await http()
        .get(`/passport/${publicId}/files/${randomUUID()}`)
        .expect(404);
      await http()
        .get(`/passport/${randomUUID()}/files/${randomUUID()}`)
        .expect(404);
    });

    it('keeps only the organization’s logo once withdrawn', async () => {
      const { admin, productId, publicId } = await published();
      const passport = (await view(publicId).expect(200)).body as Passport;
      await http().delete(`/products/${productId}`).set(admin).expect(204);

      await http()
        .get(passport.organization.logo?.url ?? '')
        .expect(200);
      await http()
        .get(passport.coverImage?.url ?? '')
        .expect(410);
    });

    // 1,200 requests one after another take a few seconds: a longer timeout.
    it('allows 1200 a minute per address, across files, then answers 429', async () => {
      const { publicId } = await published();
      const passport = (await view(publicId).expect(200)).body as Passport;
      const urls = [
        passport.coverImage?.url ?? '',
        passport.organization.logo?.url ?? '',
      ];
      const file = (url: string, address: string) =>
        http().get(url).set('X-Forwarded-For', address);
      const visitor = testClientAddress();
      for (let request = 0; request < 1200; request++) {
        await file(urls[request % 2] ?? '', visitor).expect(200);
      }

      const limited = await file(urls[0] ?? '', visitor).expect(429);
      expect(limited.body).toMatchObject({
        status: 429,
        detail: 'Too many requests. Try again in a minute.',
      });
      // Another visitor is not affected.
      await file(urls[0] ?? '', testClientAddress()).expect(200);
    }, 30_000);
  });
});
