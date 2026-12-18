import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/create-test-app.js';
import { bearerFor, createOrganization } from './support/fixtures.js';

type Headers = { Authorization: string };

/** A real 1×1 PNG. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

interface Item {
  publicId: string;
  url: string;
  status: string;
  version: number;
  firstPublishedAt: string;
  publishedAt: string;
  withdrawnAt: string | null;
  withdrawal: { reason: string; at: string } | null;
  product: { id: string; name: string; sku: string; deletedAt: string | null };
  views: number;
}

describe('Passports (e2e)', () => {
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

  async function organization() {
    const created = await createOrganization(prisma);
    const admin = await bearerFor(app, prisma, created.id, 'ADMIN');
    const category = await prisma.category.create({
      data: { organizationId: created.id, name: 'Apparel' },
    });
    return { id: created.id, admin, categoryId: category.id };
  }

  /** A draft with everything publishing needs. */
  async function readyProduct(
    org: { admin: Headers; categoryId: string },
    name: string,
    sku: string,
  ) {
    const created = await http()
      .post('/products')
      .set(org.admin)
      .send({
        name,
        sku,
        serialNumber: `${sku}-001`,
        categoryId: org.categoryId,
        description: 'A 3-layer waterproof shell.',
        productionDate: '2026-09-14',
        originCountryCode: 'PT',
      })
      .expect(201);
    const productId = (created.body as { id: string }).id;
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
    return productId;
  }

  async function publish(admin: Headers, productId: string) {
    const response = await http()
      .post(`/products/${productId}/publish`)
      .set(admin)
      .expect(200);
    return response.body as { publicId: string };
  }

  interface List {
    data: Item[];
    meta: { page: number; pageSize: number; total: number; totalPages: number };
    counts: { all: number; active: number; withdrawn: number };
  }
  const list = async (headers: Headers, query: Record<string, string> = {}) =>
    (await http().get('/passports').query(query).set(headers).expect(200))
      .body as List;

  it('is empty until something is published', async () => {
    const org = await organization();
    await readyProduct(org, 'Arctic Trail Shell Jacket', 'NVK-JKT-2041');
    expect(await list(org.admin)).toEqual({
      data: [],
      meta: { page: 1, pageSize: 25, total: 0, totalPages: 0 },
      counts: { all: 0, active: 0, withdrawn: 0 },
    });
  });

  it('lists active passports, most recently published first', async () => {
    const org = await organization();
    const jacket = await readyProduct(
      org,
      'Arctic Trail Shell Jacket',
      'NVK-JKT-2041',
    );
    const backpack = await readyProduct(
      org,
      'Fjell 40L Hiking Backpack',
      'NVK-BPK-0408',
    );
    const { publicId } = await publish(org.admin, jacket);
    await publish(org.admin, backpack);
    // A second version needs something new to show.
    await http()
      .patch(`/products/${jacket}`)
      .set(org.admin)
      .send({ description: 'A 3-layer waterproof shell with taped seams.' })
      .expect(200);
    await publish(org.admin, jacket);

    const { data } = await list(org.admin);
    expect(data.map((item) => item.product.name)).toEqual([
      'Arctic Trail Shell Jacket',
      'Fjell 40L Hiking Backpack',
    ]);
    const [first, second] = data;
    expect(first).toEqual({
      publicId,
      url: expect.stringMatching(new RegExp(`/passport/${publicId}$`)),
      status: 'ACTIVE',
      version: 2,
      firstPublishedAt: expect.any(String),
      publishedAt: expect.any(String),
      withdrawnAt: null,
      withdrawal: null,
      product: {
        id: jacket,
        name: 'Arctic Trail Shell Jacket',
        sku: 'NVK-JKT-2041',
        deletedAt: null,
      },
      views: 0,
    });
    expect(Date.parse(first.publishedAt)).toBeGreaterThan(
      Date.parse(first.firstPublishedAt),
    );
    expect(second.version).toBe(1);

    // Editors see the same list.
    const editor = await bearerFor(app, prisma, org.id, 'EDITOR');
    expect((await list(editor)).data).toEqual(data);
  });

  it('keeps a deleted product’s passport, withdrawn, after the active ones', async () => {
    const org = await organization();
    const jacket = await readyProduct(
      org,
      'Arctic Trail Shell Jacket',
      'NVK-JKT-2041',
    );
    const backpack = await readyProduct(
      org,
      'Fjell 40L Hiking Backpack',
      'NVK-BPK-0408',
    );
    await publish(org.admin, backpack);
    await publish(org.admin, jacket);
    const before = Date.now();
    await http().delete(`/products/${jacket}`).set(org.admin).expect(204);

    const { data } = await list(org.admin);
    expect(data.map((item) => [item.product.name, item.status])).toEqual([
      ['Fjell 40L Hiking Backpack', 'ACTIVE'],
      ['Arctic Trail Shell Jacket', 'WITHDRAWN'],
    ]);
    const withdrawal = data[1].withdrawal;
    expect(withdrawal?.reason).toBe('PRODUCT_DELETED');
    expect(Date.parse(withdrawal?.at ?? '')).toBeGreaterThanOrEqual(
      before - 1000,
    );
    // The row says the product is deleted, for its Restore button.
    expect(data[1].product.deletedAt).toBe(withdrawal?.at);
    expect(data[0].product.deletedAt).toBeNull();
  });

  it('searches by product or passport ID, filters by status, and pages', async () => {
    const org = await organization();
    const jacket = await readyProduct(
      org,
      'Arctic Trail Shell Jacket',
      'NVK-JKT-2041',
    );
    const backpack = await readyProduct(
      org,
      'Fjell 40L Hiking Backpack',
      'NVK-BPK-0408',
    );
    const { publicId } = await publish(org.admin, backpack);
    await publish(org.admin, jacket);
    await http().delete(`/products/${jacket}`).set(org.admin).expect(204);
    const names = async (query: Record<string, string>) =>
      (await list(org.admin, query)).data.map((item) => item.product.name);

    expect(await names({ q: 'fjell' })).toEqual(['Fjell 40L Hiking Backpack']);
    expect(await names({ q: 'jkt-20' })).toEqual(['Arctic Trail Shell Jacket']);
    expect(await names({ q: publicId.slice(0, 8) })).toEqual([
      'Fjell 40L Hiking Backpack',
    ]);
    expect(await names({ status: 'WITHDRAWN' })).toEqual([
      'Arctic Trail Shell Jacket',
    ]);
    expect(await names({ q: 'nvk', status: 'ACTIVE' })).toEqual([
      'Fjell 40L Hiking Backpack',
    ]);

    const first = await list(org.admin, { pageSize: '1' });
    expect(first.data).toHaveLength(1);
    expect(first.meta).toEqual({
      page: 1,
      pageSize: 1,
      total: 2,
      totalPages: 2,
    });
    expect(first.counts).toEqual({ all: 2, active: 1, withdrawn: 1 });
    const searched = await list(org.admin, { q: 'fjell' });
    expect(searched.meta.total).toBe(1);
    expect(searched.counts).toEqual({ all: 2, active: 1, withdrawn: 1 });

    await http()
      .get('/passports')
      .query({ status: 'LIVE' })
      .set(org.admin)
      .expect(400);
  });

  it('shows only the organization’s own passports, to signed-in people', async () => {
    const org = await organization();
    await publish(
      org.admin,
      await readyProduct(org, 'Arctic Trail Shell Jacket', 'NVK-JKT-2041'),
    );

    const other = await organization();
    expect((await list(other.admin)).data).toEqual([]);
    await http().get('/passports').expect(401);
  });
});
