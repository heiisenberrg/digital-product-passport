import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/create-test-app.js';
import {
  createOrganization,
  createUser,
  TEST_PASSWORD,
  testClientAddress,
} from './support/fixtures.js';

type Headers = { Authorization: string };
type Change = { field: string; before: string | null; after: string | null };
type Entry = {
  id: string;
  at: string;
  actor: { id: string; name: string };
  action: string;
  entity: { type: string; id: string; name: string; deleted: boolean };
  details: Record<string, unknown>;
  changes: Change[];
  requestId: string | null;
  ipAddress?: string | null;
};
type Page = {
  data: Entry[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
  timeZone: string;
};
type ErrorBody = { errors?: { path: string; message: string }[] };

/** A real 1×1 PNG. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

describe('Audit log (e2e)', () => {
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

  /** Signs in a new user and returns their auth header and row. */
  async function signIn(
    organizationId: string,
    role: 'ADMIN' | 'EDITOR',
    name: string,
  ) {
    const user = await createUser(prisma, organizationId, { role, name });
    const response = await http()
      .post('/auth/login')
      .set('X-Forwarded-For', testClientAddress())
      .send({ email: user.email, password: TEST_PASSWORD })
      .expect(200);
    const { accessToken } = response.body as { accessToken: string };
    return { headers: { Authorization: `Bearer ${accessToken}` }, user };
  }

  /** An organization in Rome with an administrator, an editor and a category. */
  async function team() {
    const organization = await prisma.organization.update({
      where: { id: (await createOrganization(prisma)).id },
      data: { timezone: 'Europe/Rome' },
    });
    const admin = await signIn(organization.id, 'ADMIN', 'Elena Rossi');
    const editor = await signIn(organization.id, 'EDITOR', 'Marco Bianchi');
    const category = await prisma.category.create({
      data: { organizationId: organization.id, name: 'Apparel' },
    });
    return { organizationId: organization.id, admin, editor, category };
  }

  async function createProduct(headers: Headers, categoryId: string) {
    const response = await http()
      .post('/products')
      .set(headers)
      .set('X-Request-Id', 'req-create-product')
      .set('X-Forwarded-For', '203.0.113.7')
      .send({
        name: 'Arctic Trail Shell Jacket',
        sku: `NVK-${Math.random().toString(36).slice(2, 8)}`,
        serialNumber: 'NV2041-00087',
        categoryId,
      })
      .expect(201);
    return (response.body as { id: string }).id;
  }

  const history = async (headers: Headers, productId: string, query = '') =>
    (
      await http()
        .get(`/products/${productId}/history${query}`)
        .set(headers)
        .expect(200)
    ).body as Page;

  const auditLog = async (headers: Headers, query = '') =>
    (await http().get(`/audit-logs${query}`).set(headers).expect(200))
      .body as Page;

  const count = (organizationId: string) =>
    prisma.auditLog.count({ where: { organizationId } });

  describe('a product’s history', () => {
    it('records each change with who made it, its request id and what changed', async () => {
      const { admin, editor, category } = await team();
      const productId = await createProduct(editor.headers, category.id);

      await http()
        .patch(`/products/${productId}`)
        .set(editor.headers)
        .send({
          name: 'Arctic Trail Shell',
          productionDate: '2026-09-14',
          originCountryCode: 'PT',
        })
        .expect(200);
      const materials = (list: [string, number, string | null, boolean][]) =>
        http()
          .put(`/products/${productId}/materials`)
          .set(admin.headers)
          .send({
            materials: list.map(([name, percentage, country, recyclable]) => ({
              name,
              percentage,
              originCountryCode: country,
              isRecyclable: recyclable,
            })),
          })
          .expect(200);
      await materials([
        ['Recycled polyamide', 60, 'IT', true],
        ['PU coating', 4, null, false],
      ]);
      await materials([
        ['Recycled polyamide', 62, 'IT', true],
        ['Elastane', 2, null, false],
      ]);
      // The same list again changes nothing, and records nothing.
      await materials([
        ['Recycled polyamide', 62, 'IT', true],
        ['Elastane', 2, null, false],
      ]);
      await http()
        .put(`/products/${productId}/sustainability`)
        .set(editor.headers)
        .send({
          carbonFootprintKgCo2e: 11.6,
          waterConsumptionLiters: 1200,
          recycledContentPct: null,
          repairabilityScore: null,
          isRecyclable: true,
        })
        .expect(200);

      const page = await history(editor.headers, productId);
      expect(page.timeZone).toBe('Europe/Rome');
      expect(page.meta).toEqual({
        page: 1,
        pageSize: 25,
        total: 5,
        totalPages: 1,
      });
      expect(page.data.map((entry) => entry.action)).toEqual([
        'SUSTAINABILITY_UPDATED',
        'MATERIALS_UPDATED',
        'MATERIALS_UPDATED',
        'PRODUCT_UPDATED',
        'PRODUCT_CREATED',
      ]);
      const [figures, materialsEdit, , general, created] = page.data;

      expect(created).toMatchObject({
        actor: { id: editor.user.id, name: 'Marco Bianchi' },
        entity: {
          type: 'product',
          id: productId,
          name: 'Arctic Trail Shell Jacket',
          deleted: false,
        },
        details: {},
        changes: [],
        requestId: 'req-create-product',
      });
      // Addresses are for administrators, in the audit log.
      expect(created).not.toHaveProperty('ipAddress');

      expect(general?.entity.name).toBe('Arctic Trail Shell');
      expect(general?.changes).toEqual([
        {
          field: 'name',
          before: 'Arctic Trail Shell Jacket',
          after: 'Arctic Trail Shell',
        },
        { field: 'production date', before: null, after: '14 Sep 2026' },
        { field: 'origin country', before: null, after: 'Portugal' },
      ]);
      expect(general?.requestId).toMatch(/^[0-9a-f-]{36}$/);

      expect(materialsEdit?.actor.name).toBe('Elena Rossi');
      expect(materialsEdit?.changes).toEqual([
        {
          field: 'Recycled polyamide',
          before: '60% · Italy · recyclable',
          after: '62% · Italy · recyclable',
        },
        { field: 'Elastane', before: null, after: '2%' },
        { field: 'PU coating', before: '4%', after: null },
      ]);
      expect(figures?.changes).toEqual([
        { field: 'carbon footprint', before: null, after: '11.6 kg CO₂e' },
        { field: 'water consumption', before: null, after: '1,200 litres' },
        { field: 'recyclable', before: null, after: 'yes' },
      ]);

      // Pages, newest first.
      const second = await history(
        editor.headers,
        productId,
        '?pageSize=2&page=2',
      );
      expect(second.data.map((entry) => entry.action)).toEqual([
        'MATERIALS_UPDATED',
        'PRODUCT_UPDATED',
      ]);
    });

    it('records images, certifications and documents by name', async () => {
      const { editor, category } = await team();
      const productId = await createProduct(editor.headers, category.id);
      const image = (filename: string) =>
        http()
          .post(`/products/${productId}/images`)
          .set(editor.headers)
          .field('kind', 'cover')
          .attach('file', PNG, { filename, contentType: 'image/png' })
          .expect(201);
      await image('front.png');
      await image('front-v2.png');
      await http()
        .post(`/products/${productId}/documents`)
        .set(editor.headers)
        .field('kind', 'warranty')
        .attach('file', Buffer.from('%PDF-1.4\n%%EOF\n'), {
          filename: 'warranty.pdf',
          contentType: 'application/pdf',
        })
        .expect(201);

      const certificate = await http()
        .post(`/products/${productId}/certifications`)
        .set(editor.headers)
        .field('name', 'Global Recycled Standard (GRS)')
        .field('issuingAuthority', 'Textile Exchange')
        .field('issueDate', '2026-03-02')
        .attach('file', Buffer.from('%PDF-1.4\n%%EOF\n'), {
          filename: 'grs.pdf',
          contentType: 'application/pdf',
        })
        .expect(201);
      await http()
        .delete(
          `/products/${productId}/certifications/${(certificate.body as { id: string }).id}`,
        )
        .set(editor.headers)
        .expect(204);

      const page = await history(editor.headers, productId);
      const [removed, certified, document, replaced, added] = page.data;
      expect(certified).toMatchObject({
        action: 'CERTIFICATION_ADDED',
        details: { name: 'Global Recycled Standard (GRS)' },
        changes: [
          {
            field: 'issuing authority',
            before: null,
            after: 'Textile Exchange',
          },
          { field: 'issue date', before: null, after: '2 Mar 2026' },
          { field: 'certificate', before: null, after: 'grs.pdf' },
        ],
      });
      expect(removed).toMatchObject({
        action: 'CERTIFICATION_REMOVED',
        details: { name: 'Global Recycled Standard (GRS)' },
      });
      expect(removed?.changes.map((change) => change.after)).toEqual([
        null,
        null,
        null,
      ]);
      expect(added).toMatchObject({
        action: 'IMAGE_ADDED',
        details: { image: 'cover', name: 'front.png' },
        changes: [{ field: 'file', before: null, after: 'front.png' }],
      });
      expect(replaced).toMatchObject({
        action: 'IMAGE_REPLACED',
        details: { image: 'cover', name: 'front-v2.png' },
        changes: [
          { field: 'file', before: 'front.png', after: 'front-v2.png' },
        ],
      });
      expect(document).toMatchObject({
        action: 'DOCUMENT_ADDED',
        details: { name: 'Warranty' },
        changes: [
          { field: 'title', before: null, after: 'Warranty' },
          { field: 'file', before: null, after: 'warranty.pdf' },
        ],
      });
    });

    it('records nothing for a change that is refused', async () => {
      const { organizationId, editor, category } = await team();
      const productId = await createProduct(editor.headers, category.id);
      const before = await count(organizationId);

      await http()
        .put(`/products/${productId}/materials`)
        .set(editor.headers)
        .send({
          materials: [
            {
              name: 'Wool',
              percentage: 120,
              originCountryCode: null,
              isRecyclable: false,
            },
          ],
        })
        .expect((response) =>
          expect(response.status).toBeGreaterThanOrEqual(400),
        );
      await http()
        .patch(`/products/${productId}`)
        .set(editor.headers)
        .send({ originCountryCode: 'ZZ' })
        .expect(422);

      expect(await count(organizationId)).toBe(before);
    });

    it('records publishing, unpublishing, deleting and restoring', async () => {
      const { admin, editor, category } = await team();
      const productId = await createProduct(editor.headers, category.id);
      await http()
        .patch(`/products/${productId}`)
        .set(editor.headers)
        .send({
          description: 'A 3-layer waterproof shell.',
          productionDate: '2026-09-14',
          originCountryCode: 'PT',
        })
        .expect(200);
      await http()
        .post(`/products/${productId}/images`)
        .set(editor.headers)
        .field('kind', 'cover')
        .attach('file', PNG, {
          filename: 'front.png',
          contentType: 'image/png',
        })
        .expect(201);
      await http()
        .put(`/products/${productId}/sustainability`)
        .set(editor.headers)
        .send({
          carbonFootprintKgCo2e: 14.2,
          waterConsumptionLiters: 86,
          recycledContentPct: 76,
          repairabilityScore: 8.4,
          isRecyclable: true,
        })
        .expect(200);
      await http()
        .post(`/products/${productId}/publish`)
        .set(editor.headers)
        .expect(200);
      await http()
        .post(`/products/${productId}/unpublish`)
        .set(admin.headers)
        .expect(200);
      await http()
        .delete(`/products/${productId}`)
        .set(admin.headers)
        .expect(204);

      // A deleted product's history is gone with it; the audit log keeps it.
      await http()
        .get(`/products/${productId}/history`)
        .set(editor.headers)
        .expect(404);
      const log = await auditLog(admin.headers, '?type=passports');
      expect(log.data).toMatchObject([
        {
          action: 'PASSPORT_UNPUBLISHED',
          actor: { name: 'Elena Rossi' },
          details: { version: 1 },
          entity: { id: productId, deleted: true },
        },
        {
          action: 'PASSPORT_PUBLISHED',
          actor: { name: 'Marco Bianchi' },
          details: { version: 1 },
          entity: { id: productId, deleted: true },
        },
      ]);

      await http()
        .post(`/products/${productId}/restore`)
        .set(admin.headers)
        .expect(200);
      const page = await history(editor.headers, productId, '?pageSize=4');
      expect(page.data.map((entry) => entry.action)).toEqual([
        'PRODUCT_RESTORED',
        'PRODUCT_DELETED',
        'PASSPORT_UNPUBLISHED',
        'PASSPORT_PUBLISHED',
      ]);
      expect(page.data.every((entry) => !entry.entity.deleted)).toBe(true);
    });

    it('is any signed-in user’s, for their organization’s live products', async () => {
      const { editor, category } = await team();
      const productId = await createProduct(editor.headers, category.id);
      const stranger = await team();

      await http()
        .get(`/products/${productId}/history`)
        .set(stranger.admin.headers)
        .expect(404);
      await http()
        .get('/products/not-a-uuid/history')
        .set(editor.headers)
        .expect(400);
      await http().get(`/products/${productId}/history`).expect(401);
    });
  });

  describe('the organization’s audit log', () => {
    it('records users, categories, the organization and passwords, with the address', async () => {
      const { admin, editor, category } = await team();
      const created = await http()
        .post('/users')
        .set(admin.headers)
        .set('X-Forwarded-For', '203.0.113.9')
        .send({
          name: 'Sofia Lindqvist',
          email: `sofia-${Date.now()}@test.example`,
          role: 'EDITOR',
          password: 'a long enough password',
        })
        .expect(201);
      const sofia = (created.body as { id: string }).id;
      await http()
        .patch(`/users/${sofia}`)
        .set(admin.headers)
        .send({ role: 'ADMIN', password: 'another long password' })
        .expect(200);
      await http()
        .patch(`/categories/${category.id}`)
        .set(admin.headers)
        .send({ name: 'Outerwear' })
        .expect(200);
      await http()
        .delete(`/categories/${category.id}`)
        .set(admin.headers)
        .expect(204);
      await http()
        .patch('/organization')
        .set(admin.headers)
        .send({ name: 'Nordvik Outdoor', website: null })
        .expect(200);
      await http()
        .patch('/users/me/password')
        .set(editor.headers)
        .send({
          currentPassword: TEST_PASSWORD,
          newPassword: 'a brand new password',
        })
        .expect(200);

      const log = await auditLog(admin.headers);
      expect(log.data.map((entry) => entry.action)).toEqual([
        'PASSWORD_CHANGED',
        'ORGANIZATION_UPDATED',
        'CATEGORY_ARCHIVED',
        'CATEGORY_RENAMED',
        'USER_UPDATED',
        'USER_CREATED',
        // team()'s editor and administrator.
        'SIGNED_IN',
        'SIGNED_IN',
      ]);
      const [password, organization, archived, renamed, updated, user] =
        log.data;
      expect(user).toMatchObject({
        actor: { name: 'Elena Rossi' },
        entity: { type: 'user', id: sofia, name: 'Sofia Lindqvist' },
        details: { role: 'EDITOR' },
        ipAddress: '203.0.113.9',
      });
      expect(user?.changes.map((change) => change.field)).toEqual([
        'email',
        'role',
      ]);
      // Never the password itself.
      expect(updated?.changes).toEqual([
        { field: 'role', before: 'Editor', after: 'Administrator' },
        { field: 'password', before: null, after: 'new password set' },
      ]);
      expect(renamed).toMatchObject({
        entity: { type: 'category', name: 'Outerwear' },
        changes: [{ field: 'name', before: 'Apparel', after: 'Outerwear' }],
      });
      expect(archived?.entity).toMatchObject({
        type: 'category',
        name: 'Outerwear',
      });
      expect(organization).toMatchObject({
        entity: { type: 'organization', name: 'Nordvik Outdoor' },
        changes: [
          { field: 'name', before: 'Test Org', after: 'Nordvik Outdoor' },
        ],
      });
      expect(password).toMatchObject({
        actor: { id: editor.user.id },
        entity: { type: 'user', id: editor.user.id, name: 'Marco Bianchi' },
        changes: [],
      });
      expect(password?.ipAddress).toMatch(/^(127\.0\.0\.1|::1)$/);
    });

    it('records each sign-in with who, the request id and the address; not a failed one', async () => {
      const organization = await createOrganization(prisma);
      const user = await createUser(prisma, organization.id, {
        name: 'Elena Rossi',
      });
      const address = testClientAddress();
      const login = (password: string) =>
        http()
          .post('/auth/login')
          .set('X-Request-Id', 'req-sign-in')
          .set('X-Forwarded-For', address)
          .send({ email: user.email, password });

      await login('not the password').expect(401);
      await login(TEST_PASSWORD).expect(200);

      const entries = await prisma.auditLog.findMany({
        where: { organizationId: organization.id },
      });
      expect(entries).toEqual([
        expect.objectContaining({
          actorId: user.id,
          action: 'SIGNED_IN',
          entityType: 'USER',
          entityId: user.id,
          entityName: 'Elena Rossi',
          requestId: 'req-sign-in',
          ipAddress: address,
        }),
      ]);
    });

    it('shows sign-ins in the log, and leaves them out of the latest changes', async () => {
      const { admin, editor, category } = await team();
      await http()
        .patch(`/categories/${category.id}`)
        .set(admin.headers)
        .send({ name: 'Outerwear' })
        .expect(200);

      const log = await auditLog(admin.headers);
      expect(log.data.map((entry) => entry.action)).toEqual([
        'CATEGORY_RENAMED',
        'SIGNED_IN',
        'SIGNED_IN',
      ]);
      expect(log.data[1]).toMatchObject({
        actor: { id: editor.user.id, name: 'Marco Bianchi' },
        entity: { type: 'user', id: editor.user.id, name: 'Marco Bianchi' },
        details: {},
        changes: [],
      });
      const signIns = await auditLog(admin.headers, '?type=signIns');
      expect(signIns.data.map((entry) => entry.action)).toEqual([
        'SIGNED_IN',
        'SIGNED_IN',
      ]);
      // The dashboard's Recent activity: the latest N are N changes.
      const changes = await auditLog(admin.headers, '?changesOnly=true');
      expect(changes.data.map((entry) => entry.action)).toEqual([
        'CATEGORY_RENAMED',
      ]);
      expect(changes.meta.total).toBe(1);
    });

    it('filters by user, kind of change and days in the organization’s time zone', async () => {
      const { organizationId, admin, editor, category } = await team();
      const productId = await createProduct(editor.headers, category.id);
      await http()
        .patch(`/categories/${category.id}`)
        .set(admin.headers)
        .send({ name: 'Outerwear' })
        .expect(200);

      const byEditor = await auditLog(
        admin.headers,
        `?userId=${editor.user.id}`,
      );
      expect(byEditor.data.map((entry) => entry.action)).toEqual([
        'PRODUCT_CREATED',
        'SIGNED_IN',
      ]);
      const categories = await auditLog(admin.headers, '?type=categories');
      expect(categories.data.map((entry) => entry.action)).toEqual([
        'CATEGORY_RENAMED',
      ]);

      // 00:30 on 10 December in Rome is still the 9th in UTC; 23:30 on the 9th is 22:30 UTC.
      const entry = (createdAt: string) => ({
        organizationId,
        actorId: admin.user.id,
        action: 'PRODUCT_UPDATED' as const,
        entityType: 'PRODUCT' as const,
        entityId: productId,
        entityName: 'Arctic Trail Shell Jacket',
        createdAt: new Date(createdAt),
      });
      await prisma.auditLog.createMany({
        data: [entry('2026-12-09T23:30:00Z'), entry('2026-12-09T22:30:00Z')],
      });
      const tenth = await auditLog(
        admin.headers,
        '?from=2026-12-10&to=2026-12-10',
      );
      expect(tenth.data.map((row) => row.at)).toEqual([
        '2026-12-09T23:30:00.000Z',
      ]);
      const untilNinth = await auditLog(admin.headers, '?to=2026-12-09');
      expect(untilNinth.data.map((row) => row.at)).toEqual([
        '2026-12-09T22:30:00.000Z',
      ]);
      const sinceTenth = await auditLog(
        admin.headers,
        '?from=2026-12-10&pageSize=1',
      );
      // Today's two sign-ins and two changes, and the one at 00:30 on the 10th.
      expect(sinceTenth.meta).toMatchObject({ total: 5, totalPages: 5 });
    });

    it('is for administrators, and checks its filters', async () => {
      const { admin, editor } = await team();
      await http().get('/audit-logs').set(editor.headers).expect(403);
      await http().get('/audit-logs').expect(401);

      const backwards = await http()
        .get('/audit-logs?from=2026-12-10&to=2026-12-01')
        .set(admin.headers)
        .expect(400);
      expect((backwards.body as ErrorBody).errors).toEqual([
        {
          path: 'to',
          message: 'Choose an end date on or after the start date.',
        },
      ]);
      await http().get('/audit-logs?type=files').set(admin.headers).expect(400);
      await http().get('/audit-logs?userId=me').set(admin.headers).expect(400);
      await http()
        .get('/audit-logs?from=10-12-2026')
        .set(admin.headers)
        .expect(400);
    });

    it('only ever grows: entries can’t be changed or deleted', async () => {
      const { organizationId, editor, category } = await team();
      await createProduct(editor.headers, category.id);
      const [entry] = await prisma.auditLog.findMany({
        where: { organizationId },
      });
      const before = await count(organizationId);

      await expect(
        prisma.auditLog.update({
          where: { id: entry!.id },
          data: { entityName: 'Something else' },
        }),
      ).rejects.toThrow(/append-only/);
      await expect(
        prisma.auditLog.deleteMany({ where: { organizationId } }),
      ).rejects.toThrow(/append-only/);
      expect(await count(organizationId)).toBe(before);
    });

    it('can’t be emptied in one statement either', async () => {
      // TRUNCATE skips row triggers. It runs in a transaction that is rolled
      // back whatever happens, so a missing guard can't empty the test database.
      const attempt = prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe('TRUNCATE audit_logs');
        throw new Error('TRUNCATE went through');
      });

      await expect(attempt).rejects.toThrow(/append-only/);
    });
  });
});
