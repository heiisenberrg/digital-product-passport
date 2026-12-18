import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { contentHash } from '../src/passports/content-hash.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/create-test-app.js';
import { bearerFor, createOrganization } from './support/fixtures.js';

type Headers = { Authorization: string };
type ErrorBody = {
  detail: string;
  errors?: { path: string; message: string }[];
};
type Brief = {
  publicId: string;
  url: string;
  status: 'ACTIVE' | 'WITHDRAWN';
  version: number;
  firstPublishedAt: string;
  publishedAt: string;
  withdrawnAt: string | null;
};

/** A real 1×1 PNG. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

const FIGURES = {
  carbonFootprintKgCo2e: 14.2,
  waterConsumptionLiters: 86,
  recycledContentPct: 76,
  repairabilityScore: 8.4,
  isRecyclable: true,
};

describe('Publishing (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let publicBaseUrl: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    publicBaseUrl = app.get(ConfigService).get<string>('PUBLIC_BASE_URL') ?? '';
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  /** A fresh organization with one draft product (name, SKU, serial, category only). */
  async function draftProduct() {
    const organization = await createOrganization(prisma);
    const editor = await bearerFor(app, prisma, organization.id, 'EDITOR');
    const category = await prisma.category.create({
      data: { organizationId: organization.id, name: 'Apparel' },
    });
    const response = await http()
      .post('/products')
      .set(editor)
      .send({
        name: 'Arctic Trail Shell Jacket',
        sku: 'NVK-JKT-2041',
        serialNumber: 'NV2041-00087',
        categoryId: category.id,
      })
      .expect(201);
    const { id } = response.body as { id: string };
    return { organizationId: organization.id, editor, productId: id };
  }

  /** Fills in everything publishing needs. */
  async function makeReady(headers: Headers, productId: string) {
    await http()
      .patch(`/products/${productId}`)
      .set(headers)
      .send({
        description: 'A 3-layer waterproof shell.',
        productionDate: '2026-09-14',
        originCountryCode: 'PT',
      })
      .expect(200);
    await http()
      .post(`/products/${productId}/images`)
      .set(headers)
      .field('kind', 'cover')
      .attach('file', PNG, { filename: 'front.png', contentType: 'image/png' })
      .expect(201);
    await http()
      .put(`/products/${productId}/sustainability`)
      .set(headers)
      .send(FIGURES)
      .expect(200);
    await saveMaterials(headers, productId, [62, 38]);
  }

  function saveMaterials(
    headers: Headers,
    productId: string,
    percentages: number[],
  ) {
    return http()
      .put(`/products/${productId}/materials`)
      .set(headers)
      .send({
        materials: percentages.map((percentage, i) => ({
          name: `Material ${i + 1}`,
          percentage,
          originCountryCode: null,
          isRecyclable: i === 0,
        })),
      })
      .expect(200);
  }

  const publish = (headers: Headers, productId: string) =>
    http().post(`/products/${productId}/publish`).set(headers);

  describe('a draft that isn’t ready', () => {
    it('lists what it needs, and publishing is refused naming each field', async () => {
      const { editor, productId } = await draftProduct();

      const readiness = await http()
        .get(`/products/${productId}/readiness`)
        .set(editor)
        .expect(200);
      expect(readiness.body).toEqual({
        ready: false,
        missing: 3,
        details: {
          ok: false,
          missing: ['description', 'productionDate', 'originCountry'],
        },
        coverImage: { ok: false },
        sustainability: { ok: false, filled: 0 },
        materials: { ok: true, count: 0, totalPercent: 0 },
        certifications: { count: 0, expired: 0 },
        documents: { count: 0 },
        galleryImages: { count: 0 },
      });

      const refused = await publish(editor, productId).expect(422);
      const error = refused.body as ErrorBody;
      expect(error.detail).toBe('3 things needed to publish.');
      expect(error.errors?.map((issue) => issue.path)).toEqual([
        'description',
        'productionDate',
        'originCountryCode',
        'coverImage',
        'sustainability',
      ]);

      const product = await prisma.product.findUniqueOrThrow({
        where: { id: productId },
        select: { status: true, passport: true },
      });
      expect(product).toEqual({ status: 'DRAFT', passport: null });
    });

    it('needs materials to total exactly 100% once there are any', async () => {
      const { editor, productId } = await draftProduct();
      await makeReady(editor, productId);
      await saveMaterials(editor, productId, [62, 30]);

      const refused = await publish(editor, productId).expect(422);
      expect((refused.body as ErrorBody).errors).toEqual([
        {
          path: 'materials',
          message: 'Bring the materials to a total of 100% (now 92%).',
        },
      ]);
    });

    it('previews the saved draft, with no passport yet', async () => {
      const { editor, productId } = await draftProduct();

      const response = await http()
        .get(`/products/${productId}/preview`)
        .set(editor)
        .expect(200);
      expect(response.body).toMatchObject({
        preview: true,
        organization: { name: 'Test Org', logo: null },
        product: {
          name: 'Arctic Trail Shell Jacket',
          category: 'Apparel',
          description: null,
        },
        coverImage: null,
        sustainability: null,
        materials: [],
        passport: null,
      });
    });
  });

  describe('publishing', () => {
    it('creates the passport and version 1, and the product shows it', async () => {
      const { editor, productId } = await draftProduct();
      await makeReady(editor, productId);

      const response = await publish(editor, productId).expect(200);
      const brief = response.body as Brief;
      expect(brief).toMatchObject({ status: 'ACTIVE', version: 1 });
      expect(brief.url).toBe(`${publicBaseUrl}/passport/${brief.publicId}`);
      expect(brief.firstPublishedAt).toBe(brief.publishedAt);

      const product = await http()
        .get(`/products/${productId}`)
        .set(editor)
        .expect(200);
      expect(product.body).toMatchObject({
        status: 'PUBLISHED',
        passport: brief,
      });

      const version = await prisma.passportVersion.findFirstOrThrow({
        where: { passport: { productId } },
      });
      expect(version.version).toBe(1);
      // The stored snapshot, read back from jsonb, still matches its hash.
      expect(contentHash(version.snapshot)).toBe(version.contentHash);
      expect(version.snapshot).toMatchObject({
        schemaVersion: 1,
        // The issuer is frozen too: a new logo shows from the next publish.
        organization: { name: 'Test Org', brandColor: null, logo: null },
        product: {
          name: 'Arctic Trail Shell Jacket',
          productionDate: '2026-09-14',
        },
        sustainability: FIGURES,
      });
    });

    it('adds a version on each publish, keeping the passport ID and the frozen earlier one', async () => {
      const { editor, productId } = await draftProduct();
      await makeReady(editor, productId);
      const first = (await publish(editor, productId).expect(200))
        .body as Brief;

      await http()
        .patch(`/products/${productId}`)
        .set(editor)
        .send({ name: 'Arctic Trail Shell Jacket II' })
        .expect(200);
      const second = (await publish(editor, productId).expect(200))
        .body as Brief;

      expect(second).toMatchObject({
        publicId: first.publicId,
        version: 2,
        firstPublishedAt: first.firstPublishedAt,
      });
      const versions = await prisma.passportVersion.findMany({
        where: { passport: { productId } },
        orderBy: { version: 'asc' },
        select: { snapshot: true },
      });
      const names = versions.map(
        (v) => (v.snapshot as { product: { name: string } }).product.name,
      );
      expect(names).toEqual([
        'Arctic Trail Shell Jacket',
        'Arctic Trail Shell Jacket II',
      ]);
    });

    it('lets one of simultaneous publishes of the same content through', async () => {
      const { editor, productId } = await draftProduct();
      await makeReady(editor, productId);

      // Each waits for the one before: the first makes v1, which the others
      // would only repeat.
      const results = await Promise.all([
        publish(editor, productId),
        publish(editor, productId),
        publish(editor, productId),
      ]);
      expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
        200, 409, 409,
      ]);
      expect(
        await prisma.passportVersion.count({
          where: { passport: { productId } },
        }),
      ).toBe(1);
    });

    it('refuses to repeat the live version, unless the passport was withdrawn', async () => {
      const { organizationId, editor, productId } = await draftProduct();
      await makeReady(editor, productId);
      await publish(editor, productId).expect(200);

      const same = await publish(editor, productId).expect(409);
      expect(same.body).toMatchObject({
        status: 409,
        type: 'urn:dpp:error:conflict',
        detail: 'Nothing new to publish: v1 already shows this.',
      });
      expect(
        await prisma.passportVersion.count({
          where: { passport: { productId } },
        }),
      ).toBe(1);

      // Withdrawn, the same content goes public again, as the next version.
      const admin = await bearerFor(app, prisma, organizationId, 'ADMIN');
      await http()
        .post(`/products/${productId}/unpublish`)
        .set(admin)
        .expect(200);
      const again = (await publish(editor, productId).expect(200))
        .body as Brief;
      expect(again).toMatchObject({ status: 'ACTIVE', version: 2 });
    });

    it('publishes a new brand colour or logo alone: the issuer is on the passport', async () => {
      const { organizationId, editor, productId } = await draftProduct();
      await makeReady(editor, productId);
      await publish(editor, productId).expect(200);
      const admin = await bearerFor(app, prisma, organizationId, 'ADMIN');

      await http()
        .patch('/organization')
        .set(admin)
        .send({ brandColor: '#2F3281' })
        .expect(200);
      expect((await publish(editor, productId).expect(200)).body).toMatchObject(
        { version: 2 },
      );

      await http()
        .post('/organization/logo')
        .set(admin)
        .attach('file', PNG, { filename: 'logo.png', contentType: 'image/png' })
        .expect(200);
      expect((await publish(editor, productId).expect(200)).body).toMatchObject(
        { version: 3 },
      );

      // The timezone isn't on the passport.
      await http()
        .patch('/organization')
        .set(admin)
        .send({ timezone: 'Europe/Rome' })
        .expect(200);
      await publish(editor, productId).expect(409);
    });

    it('previews saved changes against the live passport, without a verification', async () => {
      const { editor, productId } = await draftProduct();
      await makeReady(editor, productId);
      const brief = (await publish(editor, productId).expect(200))
        .body as Brief;
      await http()
        .patch(`/products/${productId}`)
        .set(editor)
        .send({ description: 'Now with a helmet-compatible hood.' })
        .expect(200);

      const response = await http()
        .get(`/products/${productId}/preview`)
        .set(editor)
        .expect(200);
      expect(response.body).toMatchObject({
        preview: true,
        product: { description: 'Now with a helmet-compatible hood.' },
        coverImage: { url: expect.stringMatching(/^\/files\/[0-9a-f-]{36}$/) },
        sustainability: FIGURES,
        // The test organization's timezone is UTC.
        passport: {
          ...brief,
          createdOn: brief.firstPublishedAt.slice(0, 10),
          verification: null,
        },
      });
    });
  });

  describe('deleting a published product', () => {
    it('withdraws its passport in the same step, keeping its ID and versions', async () => {
      const { organizationId, editor, productId } = await draftProduct();
      await makeReady(editor, productId);
      const brief = (await publish(editor, productId).expect(200))
        .body as Brief;
      const admin = await bearerFor(app, prisma, organizationId, 'ADMIN');

      await http().delete(`/products/${productId}`).set(admin).expect(204);

      const passport = await prisma.passport.findUniqueOrThrow({
        where: { productId },
        select: {
          publicId: true,
          status: true,
          withdrawnAt: true,
          withdrawalReason: true,
          _count: { select: { versions: true } },
        },
      });
      expect(passport).toMatchObject({
        publicId: brief.publicId,
        status: 'WITHDRAWN',
        withdrawalReason: 'PRODUCT_DELETED',
        _count: { versions: 1 },
      });
      expect(passport.withdrawnAt).toBeInstanceOf(Date);
      await publish(editor, productId).expect(404);
    });
  });

  describe('unpublishing', () => {
    const unpublish = (headers: Headers, productId: string) =>
      http().post(`/products/${productId}/unpublish`).set(headers);

    it('withdraws the passport and makes the product a draft, until it is published again', async () => {
      const { organizationId, editor, productId } = await draftProduct();
      await makeReady(editor, productId);
      const first = (await publish(editor, productId).expect(200))
        .body as Brief;
      const admin = await bearerFor(app, prisma, organizationId, 'ADMIN');

      const response = await unpublish(admin, productId).expect(200);
      expect(response.body).toEqual({
        ...first,
        status: 'WITHDRAWN',
        withdrawnAt: expect.any(String),
      });
      const product = await http()
        .get(`/products/${productId}`)
        .set(editor)
        .expect(200);
      expect(product.body).toMatchObject({
        status: 'DRAFT',
        passport: { publicId: first.publicId, status: 'WITHDRAWN', version: 1 },
      });
      const passport = await prisma.passport.findUniqueOrThrow({
        where: { productId },
        select: { withdrawalReason: true, withdrawnAt: true },
      });
      expect(passport.withdrawalReason).toBe('UNPUBLISHED');
      expect(passport.withdrawnAt).toBeInstanceOf(Date);
      // Its link and QR code say it is no longer available.
      await http().get(`/passport/${first.publicId}`).expect(410);

      // Publishing again: the same passport, active, as version 2.
      const again = (await publish(editor, productId).expect(200))
        .body as Brief;
      expect(again).toMatchObject({
        publicId: first.publicId,
        status: 'ACTIVE',
        version: 2,
      });
      expect(
        await prisma.passport.findUniqueOrThrow({
          where: { productId },
          select: { withdrawalReason: true, withdrawnAt: true },
        }),
      ).toEqual({ withdrawalReason: null, withdrawnAt: null });
      await http().get(`/passport/${first.publicId}`).expect(200);
    });

    it('dates the withdrawal on the product’s passport, null while it is active', async () => {
      const { organizationId, editor, productId } = await draftProduct();
      await makeReady(editor, productId);
      await publish(editor, productId).expect(200);
      const productPassport = async () =>
        (
          (await http().get(`/products/${productId}`).set(editor).expect(200))
            .body as { passport: Brief }
        ).passport;
      expect((await productPassport()).withdrawnAt).toBeNull();

      const admin = await bearerFor(app, prisma, organizationId, 'ADMIN');
      await unpublish(admin, productId).expect(200);

      // The date the Passports page shows as "Unpublished".
      const { withdrawnAt } = await prisma.passport.findUniqueOrThrow({
        where: { productId },
        select: { withdrawnAt: true },
      });
      expect((await productPassport()).withdrawnAt).toBe(
        withdrawnAt?.toISOString(),
      );
    });

    it('is for administrators, and only for a published product', async () => {
      const { organizationId, editor, productId } = await draftProduct();
      const admin = await bearerFor(app, prisma, organizationId, 'ADMIN');

      const draft = await unpublish(admin, productId).expect(409);
      expect(draft.body).toMatchObject({
        status: 409,
        type: 'urn:dpp:error:conflict',
        detail: 'Only a published product can be unpublished.',
      });

      await makeReady(editor, productId);
      await publish(editor, productId).expect(200);
      await unpublish(editor, productId).expect(403);
      await unpublish(admin, productId).expect(200);
      await unpublish(admin, productId).expect(409);

      const other = await createOrganization(prisma);
      const stranger = await bearerFor(app, prisma, other.id, 'ADMIN');
      await unpublish(stranger, productId).expect(404);
      await unpublish(admin, 'not-a-uuid').expect(400);
      await http().post(`/products/${productId}/unpublish`).expect(401);
    });
  });

  describe('restoring a deleted product', () => {
    const restore = (headers: Headers, productId: string) =>
      http().post(`/products/${productId}/restore`).set(headers);

    it('makes its passport active again, with the same ID and version', async () => {
      const { organizationId, editor, productId } = await draftProduct();
      await makeReady(editor, productId);
      const brief = (await publish(editor, productId).expect(200))
        .body as Brief;
      const admin = await bearerFor(app, prisma, organizationId, 'ADMIN');
      await http().delete(`/products/${productId}`).set(admin).expect(204);
      await http().get(`/passport/${brief.publicId}`).expect(410);

      const restored = await restore(admin, productId).expect(200);
      expect(restored.body).toMatchObject({
        status: 'PUBLISHED',
        passport: brief,
        deletedAt: null,
      });
      expect(
        await prisma.passport.findUniqueOrThrow({
          where: { productId },
          select: { withdrawalReason: true, withdrawnAt: true },
        }),
      ).toEqual({ withdrawalReason: null, withdrawnAt: null });
      await http().get(`/passport/${brief.publicId}`).expect(200);
    });

    it('keeps a passport that was unpublished before the delete withdrawn', async () => {
      const { organizationId, editor, productId } = await draftProduct();
      await makeReady(editor, productId);
      await publish(editor, productId).expect(200);
      const admin = await bearerFor(app, prisma, organizationId, 'ADMIN');
      await http()
        .post(`/products/${productId}/unpublish`)
        .set(admin)
        .expect(200);
      await http().delete(`/products/${productId}`).set(admin).expect(204);

      const restored = await restore(admin, productId).expect(200);
      expect(restored.body).toMatchObject({
        status: 'DRAFT',
        passport: { status: 'WITHDRAWN', version: 1 },
      });
      const passport = await prisma.passport.findUniqueOrThrow({
        where: { productId },
        select: { withdrawalReason: true },
      });
      expect(passport.withdrawalReason).toBe('UNPUBLISHED');
    });
  });

  describe('version history', () => {
    type Summary = {
      version: number;
      publishedAt: string;
      publishedBy: string;
      contentHash: string;
      live: boolean;
    };
    type History = {
      pendingChanges: { savedAt: string; savedBy: string } | null;
      versions: Summary[];
    };
    const history = async (headers: Headers, productId: string) =>
      (
        await http()
          .get(`/products/${productId}/versions`)
          .set(headers)
          .expect(200)
      ).body as History;
    const changesPending = async (headers: Headers, productId: string) =>
      (
        (await http().get(`/products/${productId}`).set(headers).expect(200))
          .body as { changesPending: boolean }
      ).changesPending;

    it('lists each version, newest first, with what waits to be published', async () => {
      const { editor, productId } = await draftProduct();
      expect(await history(editor, productId)).toEqual({
        pendingChanges: null,
        versions: [],
      });
      await makeReady(editor, productId);
      const first = (await publish(editor, productId).expect(200))
        .body as Brief;
      expect(await changesPending(editor, productId)).toBe(false);

      await http()
        .patch(`/products/${productId}`)
        .set(editor)
        .send({ description: 'Now with a helmet-compatible hood.' })
        .expect(200);
      expect(await changesPending(editor, productId)).toBe(true);
      const pending = await history(editor, productId);
      expect(pending.pendingChanges).toEqual({
        savedAt: expect.any(String),
        savedBy: 'Test User',
      });

      const second = (await publish(editor, productId).expect(200))
        .body as Brief;
      const listed = await history(editor, productId);
      expect(listed.pendingChanges).toBeNull();
      expect(listed.versions).toEqual([
        {
          version: 2,
          publishedAt: second.publishedAt,
          publishedBy: 'Test User',
          contentHash: expect.stringMatching(/^[0-9a-f]{64}$/),
          live: true,
        },
        {
          version: 1,
          publishedAt: first.publishedAt,
          publishedBy: 'Test User',
          contentHash: expect.stringMatching(/^[0-9a-f]{64}$/),
          live: false,
        },
      ]);
    });

    it('shows a past version as its page showed it, verified against its hash', async () => {
      const { editor, productId } = await draftProduct();
      await makeReady(editor, productId);
      const first = (await publish(editor, productId).expect(200))
        .body as Brief;
      await http()
        .patch(`/products/${productId}`)
        .set(editor)
        .send({ name: 'Arctic Trail Shell Jacket II' })
        .expect(200);
      await publish(editor, productId).expect(200);

      const response = await http()
        .get(`/products/${productId}/versions/1`)
        .set(editor)
        .expect(200);
      const stored = await prisma.passportVersion.findFirstOrThrow({
        where: { passport: { productId }, version: 1 },
        select: { contentHash: true },
      });
      expect(response.body).toMatchObject({
        version: 1,
        publishedAt: first.publishedAt,
        publishedBy: 'Test User',
        contentHash: stored.contentHash,
        live: false,
        passport: {
          preview: false,
          product: { name: 'Arctic Trail Shell Jacket' },
          coverImage: {
            url: expect.stringMatching(/^\/files\/[0-9a-f-]{36}$/),
          },
          sustainability: FIGURES,
          passport: {
            publicId: first.publicId,
            status: 'ACTIVE',
            version: 1,
            publishedAt: first.publishedAt,
            qrCode: `/products/${productId}/qr`,
            verification: { verified: true, contentHash: stored.contentHash },
          },
        },
      });

      await http()
        .get(`/products/${productId}/versions/3`)
        .set(editor)
        .expect(404);
      for (const bad of ['0', 'two', '1.5']) {
        await http()
          .get(`/products/${productId}/versions/${bad}`)
          .set(editor)
          .expect(400);
      }
    });

    it('counts a renamed category as a change waiting to be published', async () => {
      const { organizationId, editor, productId } = await draftProduct();
      await makeReady(editor, productId);
      await publish(editor, productId).expect(200);
      const product = (
        await http().get(`/products/${productId}`).set(editor).expect(200)
      ).body as { category: { id: string } };

      // The passport shows the category's name, so the next publish changes it.
      const admin = await bearerFor(app, prisma, organizationId, 'ADMIN');
      await http()
        .patch(`/categories/${product.category.id}`)
        .set(admin)
        .send({ name: 'Outerwear' })
        .expect(200);

      expect(await changesPending(editor, productId)).toBe(true);
      expect((await history(editor, productId)).pendingChanges).not.toBeNull();
    });

    it('keeps “last saved” on the last edit, not on a delete and restore', async () => {
      const { organizationId, editor, productId } = await draftProduct();
      await makeReady(editor, productId);
      await publish(editor, productId).expect(200);
      await http()
        .patch(`/products/${productId}`)
        .set(editor)
        .send({ description: 'Now with a helmet-compatible hood.' })
        .expect(200);
      const edited = (await history(editor, productId)).pendingChanges;
      expect(edited).not.toBeNull();

      const admin = await bearerFor(app, prisma, organizationId, 'ADMIN');
      await http().delete(`/products/${productId}`).set(admin).expect(204);
      await http()
        .post(`/products/${productId}/restore`)
        .set(admin)
        .expect(200);

      expect((await history(editor, productId)).pendingChanges).toEqual(edited);
    });

    it('has no live version once the passport is withdrawn', async () => {
      const { organizationId, editor, productId } = await draftProduct();
      await makeReady(editor, productId);
      await publish(editor, productId).expect(200);
      const admin = await bearerFor(app, prisma, organizationId, 'ADMIN');
      await http()
        .post(`/products/${productId}/unpublish`)
        .set(admin)
        .expect(200);

      const listed = await history(editor, productId);
      expect(listed.versions.map((v) => v.live)).toEqual([false]);
      // A draft has nothing "pending": it isn't published.
      await http()
        .patch(`/products/${productId}`)
        .set(editor)
        .send({ description: 'Edited while unpublished.' })
        .expect(200);
      expect((await history(editor, productId)).pendingChanges).toBeNull();
      expect(await changesPending(editor, productId)).toBe(false);
    });

    it('counts only edits that change the passport, not undone ones or a restore', async () => {
      const { organizationId, editor, productId } = await draftProduct();
      await makeReady(editor, productId);
      await publish(editor, productId).expect(200);

      // Changed, then changed back: the saved data matches the live version.
      for (const description of [
        'Briefly different.',
        'A 3-layer waterproof shell.',
      ]) {
        await http()
          .patch(`/products/${productId}`)
          .set(editor)
          .send({ description })
          .expect(200);
      }
      expect(await changesPending(editor, productId)).toBe(false);

      const admin = await bearerFor(app, prisma, organizationId, 'ADMIN');
      await http().delete(`/products/${productId}`).set(admin).expect(204);
      await http()
        .post(`/products/${productId}/restore`)
        .set(admin)
        .expect(200);
      expect(await changesPending(editor, productId)).toBe(false);

      // A section counts too: the materials are part of the passport.
      await saveMaterials(editor, productId, [60, 40]);
      expect(await changesPending(editor, productId)).toBe(true);
      const list = await http().get('/products').set(editor).expect(200);
      const body = list.body as {
        data: { id: string; changesPending: boolean }[];
        counts: { changesPending: number };
      };
      expect(body.data.find((row) => row.id === productId)).toMatchObject({
        changesPending: true,
      });
      expect(body.counts.changesPending).toBe(1);
    });

    it('counts changes pending only for a list that shows the count', async () => {
      const { organizationId, editor, productId } = await draftProduct();
      await makeReady(editor, productId);
      await publish(editor, productId).expect(200);
      await saveMaterials(editor, productId, [60, 40]);
      type List = {
        data: { id: string; changesPending: boolean }[];
        counts: Record<string, number>;
      };

      // A list that doesn't show the count: each match still says so, no count.
      const quick = (
        await http()
          .get('/products')
          .query({ q: 'NVK-JKT', pageSize: 5, pendingCount: 'skip' })
          .set(editor)
          .expect(200)
      ).body as List;
      expect(quick.data).toEqual([
        expect.objectContaining({ id: productId, changesPending: true }),
      ]);
      expect(quick.counts).not.toHaveProperty('changesPending');

      // The deleted products: none can have changes pending, no count.
      const admin = await bearerFor(app, prisma, organizationId, 'ADMIN');
      const deleted = (
        await http()
          .get('/products')
          .query({ deleted: 'only' })
          .set(admin)
          .expect(200)
      ).body as List;
      expect(deleted.counts).not.toHaveProperty('changesPending');

      // The Products page shows it.
      const list = (await http().get('/products').set(editor).expect(200))
        .body as List;
      expect(list.counts.changesPending).toBe(1);
    });

    it('is “not found” for another organization’s or a deleted product', async () => {
      const { organizationId, editor, productId } = await draftProduct();
      await makeReady(editor, productId);
      await publish(editor, productId).expect(200);
      const other = await createOrganization(prisma);
      const stranger = await bearerFor(app, prisma, other.id, 'ADMIN');

      await http()
        .get(`/products/${productId}/versions`)
        .set(stranger)
        .expect(404);
      await http()
        .get(`/products/${productId}/versions/1`)
        .set(stranger)
        .expect(404);
      await http().get('/products/not-a-uuid/versions').set(editor).expect(400);
      await http().get(`/products/${productId}/versions`).expect(401);

      const admin = await bearerFor(app, prisma, organizationId, 'ADMIN');
      await http().delete(`/products/${productId}`).set(admin).expect(204);
      await http()
        .get(`/products/${productId}/versions`)
        .set(editor)
        .expect(404);
    });
  });

  describe('access', () => {
    it('is “not found” for another organization’s product, and 400 for a malformed id', async () => {
      const { productId } = await draftProduct();
      const other = await createOrganization(prisma);
      const stranger = await bearerFor(app, prisma, other.id, 'ADMIN');

      await http()
        .get(`/products/${productId}/readiness`)
        .set(stranger)
        .expect(404);
      await http()
        .get(`/products/${productId}/preview`)
        .set(stranger)
        .expect(404);
      await publish(stranger, productId).expect(404);
      await http()
        .post('/products/not-a-uuid/publish')
        .set(stranger)
        .expect(400);
      await http().post(`/products/${productId}/publish`).expect(401);
    });
  });
});
