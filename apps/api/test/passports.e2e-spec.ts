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
  withdrawal: { reason: string; at: string } | null;
  product: { id: string; name: string; sku: string };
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

  const list = async (headers: Headers) =>
    (await http().get('/passports').set(headers).expect(200)).body as {
      data: Item[];
    };

  it('is empty until something is published', async () => {
    const org = await organization();
    await readyProduct(org, 'Arctic Trail Shell Jacket', 'NVK-JKT-2041');
    expect(await list(org.admin)).toEqual({ data: [] });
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
      withdrawal: null,
      product: {
        id: jacket,
        name: 'Arctic Trail Shell Jacket',
        sku: 'NVK-JKT-2041',
      },
      views: 0,
    });
    expect(Date.parse(first.publishedAt)).toBeGreaterThan(
      Date.parse(first.firstPublishedAt),
    );
    expect(second.version).toBe(1);

    // Editors see the same list.
    const editor = await bearerFor(app, prisma, org.id, 'EDITOR');
    expect(await list(editor)).toEqual({ data });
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
  });

  it('shows only the organization’s own passports, to signed-in people', async () => {
    const org = await organization();
    await publish(
      org.admin,
      await readyProduct(org, 'Arctic Trail Shell Jacket', 'NVK-JKT-2041'),
    );

    const other = await organization();
    expect(await list(other.admin)).toEqual({ data: [] });
    await http().get('/passports').expect(401);
  });
});
