import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/create-test-app.js';
import { bearerFor, createOrganization } from './support/fixtures.js';

type Headers = { Authorization: string };

describe('Products (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await prisma.country.createMany({
      data: [
        { code: 'PT', name: 'Portugal' },
        { code: 'VN', name: 'Vietnam' },
      ],
      skipDuplicates: true,
    });
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  /** A fresh organization with two categories, one archived, and its people signed in. */
  async function organizationWithPeople() {
    const organization = await createOrganization(prisma);
    const apparel = await prisma.category.create({
      data: { organizationId: organization.id, name: 'Apparel' },
    });
    const gloves = await prisma.category.create({
      data: {
        organizationId: organization.id,
        name: 'Gloves',
        deletedAt: new Date(),
      },
    });
    return {
      organization,
      apparel,
      gloves,
      admin: await bearerFor(app, prisma, organization.id, 'ADMIN'),
      editor: await bearerFor(app, prisma, organization.id, 'EDITOR'),
    };
  }

  async function createProduct(
    auth: Headers,
    body: Record<string, unknown>,
  ): Promise<{ id: string; updatedAt: string }> {
    const response = await http()
      .post('/products')
      .set(auth)
      .send(body)
      .expect(201);
    return response.body as { id: string; updatedAt: string };
  }

  describe('POST /products', () => {
    it('saves a draft and says where it lives', async () => {
      const { editor, apparel } = await organizationWithPeople();

      const response = await http()
        .post('/products')
        .set(editor)
        .send({
          name: '  Arctic   Trail Shell Jacket ',
          sku: 'NVK-JKT-2041',
          serialNumber: 'NV2041-00087',
          categoryId: apparel.id,
          description: '   ',
          productionDate: '2026-09-14',
          originCountryCode: 'PT',
        })
        .expect(201);

      const body = response.body as { id: string };
      expect(response.headers['location']).toBe(`/products/${body.id}`);
      expect(response.body).toEqual({
        id: expect.any(String),
        name: 'Arctic Trail Shell Jacket',
        sku: 'NVK-JKT-2041',
        serialNumber: 'NV2041-00087',
        status: 'DRAFT',
        category: { id: apparel.id, name: 'Apparel', archived: false },
        originCountry: { code: 'PT', name: 'Portugal' },
        coverImage: null,
        passport: null,
        views: 0,
        description: null,
        productionDate: '2026-09-14',
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      });
    });

    it('names every missing required field', async () => {
      const { editor } = await organizationWithPeople();

      const response = await http()
        .post('/products')
        .set(editor)
        .send({ name: ' ', sku: '', serialNumber: '' })
        .expect(400);

      const errors = (response.body as { errors: { path: string }[] }).errors;
      expect(errors.map((issue) => issue.path).sort()).toEqual([
        'categoryId',
        'name',
        'serialNumber',
        'sku',
      ]);
    });

    it('refuses an archived category or another organization’s', async () => {
      const { editor, gloves } = await organizationWithPeople();
      const elsewhere = await organizationWithPeople();
      const base = { name: 'Gloves', sku: 'G-1', serialNumber: 'S-1' };

      const archived = await http()
        .post('/products')
        .set(editor)
        .send({ ...base, categoryId: gloves.id })
        .expect(422);
      expect(archived.body).toMatchObject({
        errors: [
          {
            path: 'categoryId',
            message: 'This category is archived. Choose another one.',
          },
        ],
      });

      const foreign = await http()
        .post('/products')
        .set(editor)
        .send({ ...base, categoryId: elsewhere.apparel.id })
        .expect(422);
      expect(foreign.body).toMatchObject({
        errors: [{ path: 'categoryId', message: 'Choose a category.' }],
      });
    });

    it('refuses a country that isn’t in the list', async () => {
      const { editor, apparel } = await organizationWithPeople();

      const response = await http()
        .post('/products')
        .set(editor)
        .send({
          name: 'Jacket',
          sku: 'J-1',
          serialNumber: 'S-1',
          categoryId: apparel.id,
          originCountryCode: 'ZZ',
        })
        .expect(422);

      expect(response.body).toMatchObject({
        errors: [
          {
            path: 'originCountryCode',
            message: 'Choose a country from the list.',
          },
        ],
      });
    });

    it('refuses a SKU and serial number pair that is taken, ignoring case', async () => {
      const { editor, apparel } = await organizationWithPeople();
      const base = { name: 'Jacket', categoryId: apparel.id };
      await createProduct(editor, {
        ...base,
        sku: 'NVK_JKT',
        serialNumber: 'A-1',
      });

      const response = await http()
        .post('/products')
        .set(editor)
        .send({ ...base, sku: 'nvk_jkt', serialNumber: 'a-1' })
        .expect(409);

      const message =
        'Another product already uses this SKU and serial number.';
      expect(response.body).toMatchObject({
        status: 409,
        type: 'urn:dpp:error:duplicate',
        detail: message,
        errors: [
          { path: 'sku', message },
          { path: 'serialNumber', message },
        ],
      });
      // The same SKU with another serial number is another item. "_" is no wildcard.
      await createProduct(editor, {
        ...base,
        sku: 'NVK_JKT',
        serialNumber: 'A-2',
      });
      await createProduct(editor, {
        ...base,
        sku: 'NVKXJKT',
        serialNumber: 'A-1',
      });
    });
  });

  describe('GET /products', () => {
    it('lists the organization’s products, most recently updated first', async () => {
      const { editor, apparel } = await organizationWithPeople();
      const base = { categoryId: apparel.id, serialNumber: 'S-1' };
      const first = await createProduct(editor, {
        ...base,
        name: 'First',
        sku: 'A',
      });
      await createProduct(editor, { ...base, name: 'Second', sku: 'B' });
      await http()
        .patch(`/products/${first.id}`)
        .set(editor)
        .send({ name: 'First, edited' })
        .expect(200);
      const elsewhere = await organizationWithPeople();
      await createProduct(elsewhere.editor, {
        categoryId: elsewhere.apparel.id,
        name: 'Not yours',
        sku: 'C',
        serialNumber: 'S-1',
      });

      const response = await http().get('/products').set(editor).expect(200);

      const body = response.body as { data: { name: string }[] };
      expect(body.data.map((product) => product.name)).toEqual([
        'First, edited',
        'Second',
      ]);
      expect(body.data[0]).toEqual({
        id: first.id,
        name: 'First, edited',
        sku: 'A',
        serialNumber: 'S-1',
        status: 'DRAFT',
        category: { id: apparel.id, name: 'Apparel', archived: false },
        originCountry: null,
        coverImage: null,
        passport: null,
        views: 0,
        updatedAt: expect.any(String),
      });
    });

    it('needs a signed-in user', async () => {
      await http().get('/products').expect(401);
    });
  });

  describe('GET /products/:id', () => {
    it('is not found for another organization, and refuses a bad id', async () => {
      const { editor, apparel } = await organizationWithPeople();
      const product = await createProduct(editor, {
        name: 'Jacket',
        sku: 'J',
        serialNumber: 'S',
        categoryId: apparel.id,
      });
      const elsewhere = await organizationWithPeople();

      await http().get(`/products/${product.id}`).set(editor).expect(200);
      await http()
        .get(`/products/${product.id}`)
        .set(elsewhere.editor)
        .expect(404);
      await http().get('/products/not-a-uuid').set(editor).expect(400);
    });
  });

  describe('PATCH /products/:id', () => {
    it('changes what was sent, and null clears an optional field', async () => {
      const { editor, apparel } = await organizationWithPeople();
      const product = await createProduct(editor, {
        name: 'Jacket',
        sku: 'J',
        serialNumber: 'S',
        categoryId: apparel.id,
        description: 'Warm.',
        productionDate: '2026-09-14',
        originCountryCode: 'PT',
      });

      const response = await http()
        .patch(`/products/${product.id}`)
        .set(editor)
        .send({ originCountryCode: 'VN', productionDate: null })
        .expect(200);

      expect(response.body).toMatchObject({
        name: 'Jacket',
        description: 'Warm.',
        productionDate: null,
        originCountry: { code: 'VN', name: 'Vietnam' },
      });
    });

    it('changes nothing when what was sent is already saved', async () => {
      const { editor, apparel } = await organizationWithPeople();
      const product = await createProduct(editor, {
        name: 'Jacket',
        sku: 'J',
        serialNumber: 'S',
        categoryId: apparel.id,
      });

      const response = await http()
        .patch(`/products/${product.id}`)
        .set(editor)
        .send({ name: ' Jacket ', sku: 'J', categoryId: apparel.id })
        .expect(200);

      expect((response.body as { updatedAt: string }).updatedAt).toBe(
        product.updatedAt,
      );
    });

    it('keeps an archived category, but won’t move a product into one', async () => {
      const { editor, apparel, gloves } = await organizationWithPeople();
      const product = await createProduct(editor, {
        name: 'Ski Gloves',
        sku: 'G',
        serialNumber: 'S',
        categoryId: apparel.id,
      });
      // The product's category is archived after the fact.
      await prisma.category.update({
        where: { id: apparel.id },
        data: { deletedAt: new Date() },
      });

      const kept = await http()
        .patch(`/products/${product.id}`)
        .set(editor)
        .send({ name: 'Ski Gloves, warm', categoryId: apparel.id })
        .expect(200);
      expect(kept.body).toMatchObject({
        category: { id: apparel.id, archived: true },
      });

      await http()
        .patch(`/products/${product.id}`)
        .set(editor)
        .send({ categoryId: gloves.id })
        .expect(422);
    });

    it('refuses a SKU and serial number pair another product has', async () => {
      const { editor, apparel } = await organizationWithPeople();
      const base = {
        name: 'Jacket',
        categoryId: apparel.id,
        serialNumber: 'S',
      };
      await createProduct(editor, { ...base, sku: 'TAKEN' });
      const product = await createProduct(editor, { ...base, sku: 'FREE' });

      await http()
        .patch(`/products/${product.id}`)
        .set(editor)
        .send({ sku: 'taken' })
        .expect(409);
      // Its own pair in another case is fine.
      await http()
        .patch(`/products/${product.id}`)
        .set(editor)
        .send({ sku: 'free' })
        .expect(200);
    });
  });

  describe('DELETE /products/:id', () => {
    it('lets administrators delete, after which the product is gone and its SKU free', async () => {
      const { admin, editor, apparel } = await organizationWithPeople();
      const body = {
        name: 'Jacket',
        sku: 'J',
        serialNumber: 'S',
        categoryId: apparel.id,
      };
      const product = await createProduct(editor, body);

      const refused = await http()
        .delete(`/products/${product.id}`)
        .set(editor)
        .expect(403);
      expect(refused.body).toMatchObject({ status: 403, title: 'Forbidden' });

      await http().delete(`/products/${product.id}`).set(admin).expect(204);

      await http().get(`/products/${product.id}`).set(admin).expect(404);
      await http().delete(`/products/${product.id}`).set(admin).expect(404);
      const list = await http().get('/products').set(admin).expect(200);
      expect(list.body).toEqual({ data: [] });
      await createProduct(editor, body);
    });

    it('is not found for another organization', async () => {
      const { editor, apparel } = await organizationWithPeople();
      const product = await createProduct(editor, {
        name: 'Jacket',
        sku: 'J',
        serialNumber: 'S',
        categoryId: apparel.id,
      });
      const elsewhere = await organizationWithPeople();

      await http()
        .delete(`/products/${product.id}`)
        .set(elsewhere.admin)
        .expect(404);
    });
  });
});
