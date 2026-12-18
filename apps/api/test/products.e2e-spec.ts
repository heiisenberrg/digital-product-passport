import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/create-test-app.js';
import { bearerFor, createOrganization } from './support/fixtures.js';

type Headers = { Authorization: string };
type ListBody = {
  data: { id: string; name: string; deletedAt: string | null }[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
  counts: {
    all: number;
    published: number;
    draft: number;
    changesPending: number;
    deleted: number;
  };
};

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

  /** One page of the list, for these query parameters. */
  async function listed(
    auth: Headers,
    query: Record<string, string>,
  ): Promise<ListBody> {
    const response = await http()
      .get('/products')
      .query(query)
      .set(auth)
      .expect(200);
    return response.body as ListBody;
  }
  const namesOf = (body: ListBody) => body.data.map((product) => product.name);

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
        changesPending: false,
        description: null,
        productionDate: '2026-09-14',
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
        deletedAt: null,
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

    it('is held by the database too: a pair in another case can’t slip past at the same moment', async () => {
      // Two requests at once can both pass the service's check before either
      // saves; then only the database's unique index stands between them.
      const { organization, editor, apparel } = await organizationWithPeople();
      const { id } = await createProduct(editor, {
        name: 'Jacket',
        categoryId: apparel.id,
        sku: 'NVK-JKT',
        serialNumber: 'A-1',
      });
      const saved = await prisma.product.findUniqueOrThrow({ where: { id } });
      const sameInLowerCase = {
        organizationId: organization.id,
        categoryId: apparel.id,
        name: 'Jacket',
        sku: 'nvk-jkt',
        serialNumber: 'a-1',
        createdById: saved.createdById,
        updatedById: saved.updatedById,
      };

      await expect(
        prisma.product.create({ data: sameInLowerCase }),
      ).rejects.toMatchObject({ code: 'P2002' });
      // A deleted product holds no pair, in any case.
      await prisma.product.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
      await prisma.product.create({ data: sameInLowerCase });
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
        changesPending: false,
        updatedAt: expect.any(String),
        deletedAt: null,
      });
    });

    it('needs a signed-in user', async () => {
      await http().get('/products').expect(401);
    });

    it('pages the list, with the matches’ total and the whole catalogue’s counts', async () => {
      const { editor, apparel } = await organizationWithPeople();
      for (const sku of ['A', 'B', 'C']) {
        await createProduct(editor, {
          categoryId: apparel.id,
          name: `Product ${sku}`,
          sku,
          serialNumber: 'S-1',
        });
      }

      const first = await listed(editor, { sort: 'name', pageSize: '2' });
      expect(namesOf(first)).toEqual(['Product A', 'Product B']);
      expect(first.meta).toEqual({
        page: 1,
        pageSize: 2,
        total: 3,
        totalPages: 2,
      });
      expect(first.counts).toEqual({
        all: 3,
        published: 0,
        draft: 3,
        changesPending: 0,
        deleted: 0,
      });
      const second = await listed(editor, {
        sort: 'name',
        pageSize: '2',
        page: '2',
      });
      expect(namesOf(second)).toEqual(['Product C']);
      const past = await listed(editor, { pageSize: '2', page: '3' });
      expect(past.data).toEqual([]);
      expect(past.meta.total).toBe(3);

      const searched = await listed(editor, { q: 'product b' });
      expect(namesOf(searched)).toEqual(['Product B']);
      expect(searched.meta).toMatchObject({ total: 1, totalPages: 1 });
      expect(searched.counts).toEqual({
        all: 3,
        published: 0,
        draft: 3,
        changesPending: 0,
        deleted: 0,
      });
    });

    it('finds whole words, the start of one, and any part of a name, SKU or serial number', async () => {
      const { editor, apparel } = await organizationWithPeople();
      const make = (name: string, sku: string, description?: string) =>
        createProduct(editor, {
          categoryId: apparel.id,
          name,
          sku,
          serialNumber: 'SN-1',
          description,
        });
      await make(
        'Fjellvind Softshell Jacket',
        'NVK-JKT-2041',
        'Waterproof and breathable.',
      );
      await make('Merino Base Layer', 'NVK-BSL-1100', 'Soft merino wool.');
      await make('Trail Gloves', 'GLV_77');
      const elsewhere = await organizationWithPeople();
      await createProduct(elsewhere.editor, {
        categoryId: elsewhere.apparel.id,
        name: 'Fjellvind Parka',
        sku: 'NVK-PRK',
        serialNumber: 'SN-1',
      });
      const names = async (q: string) =>
        namesOf(await listed(editor, { q, sort: 'name' }));

      const jacket = ['Fjellvind Softshell Jacket'];
      expect(await names('fjell')).toEqual(jacket); // the start of a word
      expect(await names('shell')).toEqual(jacket); // inside a word of the name
      expect(await names('JKT-20')).toEqual(jacket); // part of the SKU
      expect(await names('jackets')).toEqual(jacket); // English forms
      expect(await names('breathable')).toEqual(jacket); // the description
      expect(await names('merino wool')).toEqual(['Merino Base Layer']);
      expect(await names('nvk')).toEqual([
        'Fjellvind Softshell Jacket',
        'Merino Base Layer',
      ]);
      expect(await names('_')).toEqual(['Trail Gloves']); // taken literally
      expect(await names('merino gloves')).toEqual([]); // every word must match
      expect(await names('   ')).toHaveLength(3); // blank: no search
    });

    it('puts the closest matches first', async () => {
      const { editor, apparel } = await organizationWithPeople();
      for (const [name, sku] of [
        ['Softshell Jacket', 'SJ-1'],
        ['Rain Shell Pants', 'RP-1'],
        ['Shell Liner', 'SL-1'],
        ['Shell', 'SH-1'],
      ]) {
        await createProduct(editor, {
          categoryId: apparel.id,
          name,
          sku,
          serialNumber: 'S-1',
        });
      }

      expect(namesOf(await listed(editor, { q: 'shell' }))).toEqual([
        'Shell', // the whole name
        'Shell Liner', // starts with it
        'Rain Shell Pants', // the word, inside
        'Softshell Jacket', // part of a word
      ]);
    });

    it('filters by status, category and country of origin', async () => {
      const { organization, editor, apparel } = await organizationWithPeople();
      const footwear = await prisma.category.create({
        data: { organizationId: organization.id, name: 'Footwear' },
      });
      const jacket = await createProduct(editor, {
        categoryId: apparel.id,
        name: 'Jacket',
        sku: 'J',
        serialNumber: 'S-1',
        originCountryCode: 'PT',
      });
      await createProduct(editor, {
        categoryId: apparel.id,
        name: 'Shirt',
        sku: 'S',
        serialNumber: 'S-1',
        originCountryCode: 'VN',
      });
      await createProduct(editor, {
        categoryId: footwear.id,
        name: 'Boot',
        sku: 'B',
        serialNumber: 'S-1',
        originCountryCode: 'PT',
      });
      // Publishing needs a complete product; the list only reads the status.
      await prisma.product.update({
        where: { id: jacket.id },
        data: { status: 'PUBLISHED' },
      });
      const names = async (query: Record<string, string>) =>
        namesOf(await listed(editor, { ...query, sort: 'name' }));

      expect(await names({ status: 'PUBLISHED' })).toEqual(['Jacket']);
      expect(await names({ status: 'DRAFT' })).toEqual(['Boot', 'Shirt']);
      expect(await names({ categoryId: footwear.id })).toEqual(['Boot']);
      expect(await names({ originCountry: 'PT' })).toEqual(['Boot', 'Jacket']);
      expect(
        await names({ originCountry: 'PT', categoryId: apparel.id }),
      ).toEqual(['Jacket']);
      const filtered = await listed(editor, { status: 'DRAFT' });
      expect(filtered.counts).toEqual({
        all: 3,
        published: 1,
        draft: 2,
        changesPending: 0,
        deleted: 0,
      });
    });

    it('sorts by name, SKU, status or views, either way', async () => {
      const { editor, apparel } = await organizationWithPeople();
      const make = (name: string, sku: string) =>
        createProduct(editor, {
          categoryId: apparel.id,
          name,
          sku,
          serialNumber: 'S-1',
        });
      await make('beta', 'B-2');
      const alpha = await make('Alpha', 'c-1');
      await make('Gamma', 'A-9');
      await prisma.product.update({
        where: { id: alpha.id },
        data: { status: 'PUBLISHED' },
      });
      const names = async (query: Record<string, string>) =>
        namesOf(await listed(editor, query));

      expect(await names({ sort: 'name' })).toEqual(['Alpha', 'beta', 'Gamma']);
      expect(await names({ sort: 'name', order: 'desc' })).toEqual([
        'Gamma',
        'beta',
        'Alpha',
      ]);
      expect(await names({ sort: 'sku' })).toEqual(['Gamma', 'beta', 'Alpha']);
      expect(await names({ sort: 'status' })).toEqual([
        'beta',
        'Gamma',
        'Alpha',
      ]);
      // No views yet: ties go by name.
      expect(await names({ sort: 'views' })).toEqual([
        'Alpha',
        'beta',
        'Gamma',
      ]);
      // Without a search, relevance means the most recently edited first.
      expect(await names({ sort: 'relevance' })).toEqual([
        'Alpha',
        'Gamma',
        'beta',
      ]);
    });

    it('refuses parameters it can’t use', async () => {
      const { editor } = await organizationWithPeople();
      for (const query of [
        { pageSize: '500' },
        { page: '0' },
        { sort: 'price' },
        { order: 'up' },
        { status: 'LIVE' },
        { categoryId: 'apparel' },
        { originCountry: 'pt' },
        { q: 'a'.repeat(101) },
      ]) {
        await http().get('/products').query(query).set(editor).expect(400);
      }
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
      expect(list.body).toEqual({
        data: [],
        meta: { page: 1, pageSize: 25, total: 0, totalPages: 0 },
        counts: {
          all: 0,
          published: 0,
          draft: 0,
          changesPending: 0,
          deleted: 1,
        },
      });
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

  describe('deleted products', () => {
    /** An organization with three drafts, two of them deleted (Boot first). */
    async function withDeleted() {
      const org = await organizationWithPeople();
      const base = { categoryId: org.apparel.id, serialNumber: 'S-1' };
      const jacket = await createProduct(org.editor, {
        ...base,
        name: 'Jacket',
        sku: 'J',
      });
      const boot = await createProduct(org.editor, {
        ...base,
        name: 'Boot',
        sku: 'B',
      });
      const glove = await createProduct(org.editor, {
        ...base,
        name: 'Glove',
        sku: 'G',
      });
      for (const product of [boot, glove]) {
        await http()
          .delete(`/products/${product.id}`)
          .set(org.admin)
          .expect(204);
      }
      return { ...org, jacket, boot, glove };
    }

    const restore = (auth: Headers, id: string) =>
      http().post(`/products/${id}/restore`).set(auth);

    it('are listed for administrators with deleted=only, most recently deleted first', async () => {
      const { admin, editor, boot, glove } = await withDeleted();

      const deleted = await listed(admin, { deleted: 'only' });
      expect(namesOf(deleted)).toEqual(['Glove', 'Boot']);
      expect(deleted.data.map((product) => product.id)).toEqual([
        glove.id,
        boot.id,
      ]);
      expect(Date.parse(deleted.data[0].deletedAt ?? '')).toBeGreaterThan(0);
      expect(deleted.meta.total).toBe(2);
      // Changes pending aren't counted here: this list doesn't show them.
      expect(deleted.counts).toEqual({
        all: 1,
        published: 0,
        draft: 1,
        deleted: 2,
      });
      // Searched and sorted like the live list.
      expect(
        namesOf(await listed(admin, { deleted: 'only', q: 'boo' })),
      ).toEqual(['Boot']);
      expect(
        namesOf(await listed(admin, { deleted: 'only', sort: 'name' })),
      ).toEqual(['Boot', 'Glove']);
      // The live list leaves them out.
      expect(namesOf(await listed(admin, {}))).toEqual(['Jacket']);

      const refused = await http()
        .get('/products')
        .query({ deleted: 'only' })
        .set(editor)
        .expect(403);
      expect(refused.body).toMatchObject({
        status: 403,
        detail: 'Only administrators see deleted products.',
      });
      await http()
        .get('/products')
        .query({ deleted: 'yes' })
        .set(admin)
        .expect(400);
    });

    it('can be restored by an administrator, as they were', async () => {
      const { admin, editor, boot } = await withDeleted();

      const refused = await restore(editor, boot.id).expect(403);
      expect(refused.body).toMatchObject({ status: 403 });

      const restored = await restore(admin, boot.id).expect(200);
      expect(restored.body).toMatchObject({
        id: boot.id,
        name: 'Boot',
        status: 'DRAFT',
        passport: null,
        deletedAt: null,
      });
      await http().get(`/products/${boot.id}`).set(editor).expect(200);
      expect(namesOf(await listed(admin, { deleted: 'only' }))).toEqual([
        'Glove',
      ]);

      // Restoring a live product says so.
      const again = await restore(admin, boot.id).expect(409);
      expect(again.body).toMatchObject({
        type: 'urn:dpp:error:conflict',
        detail: 'This product isn’t deleted.',
      });
    });

    it('can’t be restored while a live product has its SKU and serial number', async () => {
      const { admin, editor, apparel, boot } = await withDeleted();
      // Taken again, in another case, after the delete freed it.
      const taker = await createProduct(editor, {
        categoryId: apparel.id,
        name: 'New boot',
        sku: 'b',
        serialNumber: 's-1',
      });

      const blocked = await restore(admin, boot.id).expect(409);
      expect(blocked.body).toMatchObject({
        status: 409,
        type: 'urn:dpp:error:duplicate',
        detail:
          'Another product now uses this SKU and serial number. Change that product first.',
      });
      await http().get(`/products/${boot.id}`).set(admin).expect(404);

      // Once that product moves to another serial number, the restore goes through.
      await http()
        .patch(`/products/${taker.id}`)
        .set(editor)
        .send({ serialNumber: 'S-2' })
        .expect(200);
      await restore(admin, boot.id).expect(200);
    });

    it('is not found for another organization, and 400 for a malformed id', async () => {
      const { boot } = await withDeleted();
      const elsewhere = await organizationWithPeople();

      await restore(elsewhere.admin, boot.id).expect(404);
      await restore(elsewhere.admin, 'not-a-uuid').expect(400);
      await http().post(`/products/${boot.id}/restore`).expect(401);
      const list = await listed(elsewhere.admin, { deleted: 'only' });
      expect(list.data).toEqual([]);
    });
  });
});
