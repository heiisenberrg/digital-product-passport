import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/create-test-app.js';
import { bearerFor, createOrganization } from './support/fixtures.js';

type Headers = { Authorization: string };
type ErrorBody = {
  detail: string;
  errors: { path: string; message: string }[];
};

const JACKET_MATERIALS = [
  {
    name: '  Recycled   polyamide (face fabric) ',
    percentage: 62,
    originCountryCode: 'TW',
    isRecyclable: true,
  },
  {
    name: 'ePTFE membrane',
    percentage: 18,
    originCountryCode: 'JP',
    isRecyclable: false,
  },
  {
    name: 'Recycled polyester (lining)',
    percentage: 14.5,
    originCountryCode: null,
    isRecyclable: true,
  },
];

const FIGURES = {
  carbonFootprintKgCo2e: 14.2,
  waterConsumptionLiters: 86,
  recycledContentPct: 76,
  repairabilityScore: 8.4,
  isRecyclable: true,
};

describe('Materials and sustainability (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await prisma.country.createMany({
      data: [
        { code: 'TW', name: 'Taiwan' },
        { code: 'JP', name: 'Japan' },
      ],
      skipDuplicates: true,
    });
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  /** A fresh organization with one draft product, and an editor signed in. */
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
    const product = response.body as { id: string };
    return { editor, productId: product.id };
  }

  async function updatedAt(productId: string): Promise<number> {
    const row = await prisma.product.findUniqueOrThrow({
      where: { id: productId },
      select: { updatedAt: true },
    });
    return row.updatedAt.getTime();
  }

  function putMaterials(auth: Headers, productId: string, materials: unknown) {
    return http()
      .put(`/products/${productId}/materials`)
      .set(auth)
      .send({ materials });
  }

  describe('materials', () => {
    it('starts empty', async () => {
      const { editor, productId } = await draftProduct();

      const response = await http()
        .get(`/products/${productId}/materials`)
        .set(editor)
        .expect(200);

      expect(response.body).toEqual({ data: [] });
    });

    it('saves the list in the order sent, and the product counts as edited', async () => {
      const { editor, productId } = await draftProduct();
      const before = await updatedAt(productId);

      const response = await putMaterials(
        editor,
        productId,
        JACKET_MATERIALS,
      ).expect(200);

      const expected = {
        data: [
          {
            id: expect.any(String),
            name: 'Recycled polyamide (face fabric)',
            percentage: 62,
            originCountry: { code: 'TW', name: 'Taiwan' },
            isRecyclable: true,
          },
          {
            id: expect.any(String),
            name: 'ePTFE membrane',
            percentage: 18,
            originCountry: { code: 'JP', name: 'Japan' },
            isRecyclable: false,
          },
          {
            id: expect.any(String),
            name: 'Recycled polyester (lining)',
            percentage: 14.5,
            originCountry: null,
            isRecyclable: true,
          },
        ],
      };
      expect(response.body).toEqual(expected);
      const read = await http()
        .get(`/products/${productId}/materials`)
        .set(editor)
        .expect(200);
      expect(read.body).toEqual(response.body);
      expect(await updatedAt(productId)).toBeGreaterThan(before);
    });

    it('changes nothing when the saved list is sent again', async () => {
      const { editor, productId } = await draftProduct();
      const first = await putMaterials(editor, productId, JACKET_MATERIALS);
      const before = await updatedAt(productId);

      const again = await putMaterials(
        editor,
        productId,
        JACKET_MATERIALS,
      ).expect(200);

      expect(again.body).toEqual(first.body);
      expect(await updatedAt(productId)).toBe(before);
    });

    it('replaces the list: reordered, one removed, one changed', async () => {
      const { editor, productId } = await draftProduct();
      await putMaterials(editor, productId, JACKET_MATERIALS).expect(200);

      const response = await putMaterials(editor, productId, [
        { ...JACKET_MATERIALS[1], percentage: 20 },
        JACKET_MATERIALS[0],
      ]).expect(200);

      const names = (response.body as { data: { name: string }[] }).data.map(
        (material) => material.name,
      );
      expect(names).toEqual([
        'ePTFE membrane',
        'Recycled polyamide (face fabric)',
      ]);
      expect(await prisma.material.count({ where: { productId } })).toBe(2);
    });

    it('saves a total under 100%: a draft can be unfinished', async () => {
      const { editor, productId } = await draftProduct();

      await putMaterials(editor, productId, [
        { ...JACKET_MATERIALS[0], percentage: 33.33 },
        { ...JACKET_MATERIALS[1], percentage: 33.33 },
      ]).expect(200);
    });

    it('refuses a total over 100% and keeps the saved list', async () => {
      const { editor, productId } = await draftProduct();
      await putMaterials(editor, productId, JACKET_MATERIALS).expect(200);

      const response = await putMaterials(editor, productId, [
        ...JACKET_MATERIALS,
        {
          name: 'Zips',
          percentage: 13.5,
          originCountryCode: null,
          isRecyclable: false,
        },
      ]).expect(422);

      const message =
        'The total is 108%. Bring it down to 100% to save the list.';
      const error = response.body as ErrorBody;
      expect(error.detail).toBe(message);
      expect(error.errors).toEqual([{ path: 'materials', message }]);
      expect(await prisma.material.count({ where: { productId } })).toBe(3);
    });

    it('puts each field’s error under its row', async () => {
      const { editor, productId } = await draftProduct();

      const response = await putMaterials(editor, productId, [
        {
          name: ' ',
          percentage: 0,
          originCountryCode: null,
          isRecyclable: true,
        },
        {
          name: 'Wool',
          percentage: 12.345,
          originCountryCode: 'tw',
          isRecyclable: true,
        },
        {
          name: 'Silk',
          percentage: 100.5,
          originCountryCode: null,
          isRecyclable: false,
        },
      ]).expect(400);

      const errors = (response.body as ErrorBody).errors;
      expect(errors).toEqual(
        expect.arrayContaining([
          { path: 'materials.0.name', message: 'Enter the material name.' },
          {
            path: 'materials.0.percentage',
            message: 'Use a percentage above 0 and up to 100.',
          },
          {
            path: 'materials.1.percentage',
            message: 'Use at most two decimals.',
          },
          {
            path: 'materials.1.originCountryCode',
            message: 'Choose a country from the list.',
          },
          {
            path: 'materials.2.percentage',
            message: 'Use a percentage above 0 and up to 100.',
          },
        ]),
      );
    });

    it('refuses a country that isn’t in the list, under its row', async () => {
      const { editor, productId } = await draftProduct();

      const response = await putMaterials(editor, productId, [
        JACKET_MATERIALS[0],
        { ...JACKET_MATERIALS[1], originCountryCode: 'ZZ' },
      ]).expect(422);

      expect((response.body as ErrorBody).errors).toEqual([
        {
          path: 'materials.1.originCountryCode',
          message: 'Choose a country from the list.',
        },
      ]);
    });

    it('removes every material when the list is empty', async () => {
      const { editor, productId } = await draftProduct();
      await putMaterials(editor, productId, JACKET_MATERIALS).expect(200);

      await putMaterials(editor, productId, []).expect(200);

      expect(await prisma.material.count({ where: { productId } })).toBe(0);
    });

    it('is not found for another organization’s or a deleted product', async () => {
      const { productId, editor } = await draftProduct();
      const elsewhere = await draftProduct();

      await http()
        .get(`/products/${productId}/materials`)
        .set(elsewhere.editor)
        .expect(404);
      await putMaterials(elsewhere.editor, productId, []).expect(404);

      await prisma.product.update({
        where: { id: productId },
        data: { deletedAt: new Date() },
      });
      await http()
        .get(`/products/${productId}/materials`)
        .set(editor)
        .expect(404);
    });

    it('needs a signed-in user and a product id', async () => {
      const { editor, productId } = await draftProduct();

      await http().get(`/products/${productId}/materials`).expect(401);
      await http().get('/products/not-an-id/materials').set(editor).expect(400);
    });
  });

  describe('sustainability', () => {
    it('reads all null before the first save', async () => {
      const { editor, productId } = await draftProduct();

      const response = await http()
        .get(`/products/${productId}/sustainability`)
        .set(editor)
        .expect(200);

      expect(response.body).toEqual({
        carbonFootprintKgCo2e: null,
        waterConsumptionLiters: null,
        recycledContentPct: null,
        repairabilityScore: null,
        isRecyclable: null,
      });
    });

    it('saves all five figures as numbers', async () => {
      const { editor, productId } = await draftProduct();
      const before = await updatedAt(productId);

      const response = await http()
        .put(`/products/${productId}/sustainability`)
        .set(editor)
        .send(FIGURES)
        .expect(200);

      expect(response.body).toEqual(FIGURES);
      const read = await http()
        .get(`/products/${productId}/sustainability`)
        .set(editor)
        .expect(200);
      expect(read.body).toEqual(FIGURES);
      expect(await updatedAt(productId)).toBeGreaterThan(before);
    });

    it('saves some figures: a draft can be unfinished', async () => {
      const { editor, productId } = await draftProduct();
      const partial = {
        ...FIGURES,
        waterConsumptionLiters: null,
        isRecyclable: null,
      };

      const response = await http()
        .put(`/products/${productId}/sustainability`)
        .set(editor)
        .send(partial)
        .expect(200);

      expect(response.body).toEqual(partial);
    });

    it('changes nothing when the saved figures are sent again', async () => {
      const { editor, productId } = await draftProduct();
      const save = () =>
        http()
          .put(`/products/${productId}/sustainability`)
          .set(editor)
          .send(FIGURES)
          .expect(200);
      await save();
      const before = await updatedAt(productId);

      await save();

      expect(await updatedAt(productId)).toBe(before);
    });

    it('names each figure out of range', async () => {
      const { editor, productId } = await draftProduct();

      const response = await http()
        .put(`/products/${productId}/sustainability`)
        .set(editor)
        .send({
          carbonFootprintKgCo2e: -1,
          waterConsumptionLiters: 86.123,
          recycledContentPct: 101,
          repairabilityScore: 8.45,
        })
        .expect(400);

      expect((response.body as ErrorBody).errors).toEqual(
        expect.arrayContaining([
          {
            path: 'carbonFootprintKgCo2e',
            message: 'Use a number from 0 to 99,999,999.99.',
          },
          {
            path: 'waterConsumptionLiters',
            message: 'Use at most two decimals.',
          },
          {
            path: 'recycledContentPct',
            message: 'Use a percentage from 0 to 100.',
          },
          {
            path: 'repairabilityScore',
            message: 'Use one decimal at most, like 8.4.',
          },
          { path: 'isRecyclable', message: 'Choose Yes or No.' },
        ]),
      );
    });

    it('is not found for another organization’s product', async () => {
      const { productId } = await draftProduct();
      const elsewhere = await draftProduct();

      await http()
        .put(`/products/${productId}/sustainability`)
        .set(elsewhere.editor)
        .send(FIGURES)
        .expect(404);
    });
  });
});
