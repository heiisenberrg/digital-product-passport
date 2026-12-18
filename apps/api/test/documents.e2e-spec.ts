import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/create-test-app.js';
import { bearerFor, createOrganization } from './support/fixtures.js';

type Headers = { Authorization: string };
type ErrorBody = {
  detail: string;
  errors?: { path: string; message: string }[];
};
type ProductDocument = {
  id: string;
  kind: 'user_manual' | 'warranty' | 'technical_datasheet';
  title: string;
  file: {
    id: string;
    name: string;
    contentType: string;
    sizeBytes: number;
    url: string;
  };
};

/** A minimal PDF: the type is detected from the leading "%PDF-". */
function pdf(text = 'Warranty'): Buffer {
  return Buffer.from(
    `%PDF-1.4\n1 0 obj << /Type /Catalog /Title (${text}) >> endobj\n` +
      'trailer << /Root 1 0 R >>\n%%EOF\n',
  );
}
/** A real 1×1 PNG. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

const UPLOADS = process.env['UPLOADS_DIR'] ?? '';

/** Stored PDFs on the test disk. */
function storedPdfs(): number {
  const folder = join(UPLOADS, 'pdfs');
  return existsSync(folder) ? readdirSync(folder).length : 0;
}

describe('Documents (e2e)', () => {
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

  /** A fresh organization with a draft product, and an editor signed in. */
  async function draftProduct(organizationId?: string) {
    const orgId = organizationId ?? (await createOrganization(prisma)).id;
    const editor = await bearerFor(app, prisma, orgId, 'EDITOR');
    const category = await prisma.category.create({
      data: { organizationId: orgId, name: `Apparel ${Math.random()}` },
    });
    const response = await http()
      .post('/products')
      .set(editor)
      .send({
        name: 'Arctic Trail Shell Jacket',
        sku: `NVK-JKT-${Math.floor(Math.random() * 1e6)}`,
        serialNumber: 'NV2041-00087',
        categoryId: category.id,
      })
      .expect(201);
    const product = response.body as { id: string };
    return { editor, productId: product.id, organizationId: orgId };
  }

  function upload(
    headers: Headers,
    productId: string,
    kind: string,
    options: { title?: string; file?: Buffer; filename?: string } = {},
  ) {
    let call = http()
      .post(`/products/${productId}/documents`)
      .set(headers)
      .field('kind', kind);
    if (options.title !== undefined) call = call.field('title', options.title);
    return call.attach('file', options.file ?? pdf(), {
      filename: options.filename ?? 'Nordvik-Warranty-5-years.pdf',
      contentType: 'application/pdf',
    });
  }

  async function list(headers: Headers, productId: string) {
    const response = await http()
      .get(`/products/${productId}/documents`)
      .set(headers)
      .expect(200);
    return (response.body as { data: ProductDocument[] }).data;
  }

  async function updatedAt(headers: Headers, productId: string) {
    const response = await http()
      .get(`/products/${productId}`)
      .set(headers)
      .expect(200);
    return (response.body as { updatedAt: string }).updatedAt;
  }

  describe('uploading', () => {
    it('fills the slot, titled after it, and serves the PDF', async () => {
      const { editor, productId } = await draftProduct();
      const file = pdf();

      const response = await upload(editor, productId, 'warranty', {
        file,
      }).expect(201);

      const document = response.body as ProductDocument;
      expect(document).toEqual({
        id: expect.any(String),
        kind: 'warranty',
        title: 'Warranty',
        file: {
          id: expect.any(String),
          name: 'Nordvik-Warranty-5-years.pdf',
          contentType: 'application/pdf',
          sizeBytes: file.length,
          url: `/files/${document.file.id}`,
        },
      });
      expect(await list(editor, productId)).toEqual([document]);
      const served = await http()
        .get(document.file.url)
        .set(editor)
        .expect(200);
      expect(served.headers['content-type']).toBe('application/pdf');
    });

    it('keeps a title sent with the upload', async () => {
      const { editor, productId } = await draftProduct();
      const response = await upload(editor, productId, 'warranty', {
        title: '  Warranty · 5 years ',
      }).expect(201);
      expect((response.body as ProductDocument).title).toBe(
        'Warranty · 5 years',
      );
    });

    it('replaces the PDF of a filled slot, keeping its title and the old PDF', async () => {
      const { editor, productId } = await draftProduct();
      const first = (
        await upload(editor, productId, 'warranty', {
          title: 'Warranty · 5 years',
        }).expect(201)
      ).body as ProductDocument;

      // 200, not 201: the document was there already.
      const second = (
        await upload(editor, productId, 'warranty', {
          file: pdf('Warranty 2027'),
          filename: 'warranty-2027.pdf',
        }).expect(200)
      ).body as ProductDocument;

      expect(second).toMatchObject({
        id: first.id,
        title: 'Warranty · 5 years',
        file: { name: 'warranty-2027.pdf' },
      });
      expect(second.file.id).not.toBe(first.file.id);
      expect(await list(editor, productId)).toEqual([second]);
      await http().get(first.file.url).set(editor).expect(200);
    });

    it('lists the slots in the passport’s order', async () => {
      const { editor, productId } = await draftProduct();
      for (const kind of ['technical_datasheet', 'user_manual', 'warranty']) {
        await upload(editor, productId, kind).expect(201);
      }
      const documents = await list(editor, productId);
      expect(documents.map((document) => document.kind)).toEqual([
        'user_manual',
        'warranty',
        'technical_datasheet',
      ]);
      expect(documents.map((document) => document.title)).toEqual([
        'User manual',
        'Warranty',
        'Technical datasheet',
      ]);
    });
  });

  describe('refusing', () => {
    it('refuses an unknown slot, and keeps no file', async () => {
      const { editor, productId } = await draftProduct();
      const before = storedPdfs();

      const response = await upload(editor, productId, 'care_label').expect(
        400,
      );

      expect((response.body as ErrorBody).errors).toEqual([
        {
          path: 'kind',
          message: 'Choose user_manual, warranty or technical_datasheet.',
        },
      ]);
      expect(storedPdfs()).toBe(before);
    });

    it('refuses a file that isn’t a PDF', async () => {
      const { editor, productId } = await draftProduct();
      const response = await upload(editor, productId, 'warranty', {
        file: PNG,
        filename: 'care-label.pdf',
      }).expect(415);
      expect((response.body as ErrorBody).detail).toBe(
        'Only PDF files are accepted.',
      );
    });

    it('asks for a file', async () => {
      const { editor, productId } = await draftProduct();
      const response = await http()
        .post(`/products/${productId}/documents`)
        .set(editor)
        .field('kind', 'warranty')
        .expect(400);
      expect((response.body as ErrorBody).errors).toEqual([
        { path: 'file', message: 'Choose a file to upload.' },
      ]);
    });
  });

  describe('editing the title', () => {
    it('changes the title, and the product only when it changed', async () => {
      const { editor, productId } = await draftProduct();
      const document = (await upload(editor, productId, 'warranty').expect(201))
        .body as ProductDocument;
      const before = await updatedAt(editor, productId);

      await http()
        .patch(`/products/${productId}/documents/${document.id}`)
        .set(editor)
        .send({ title: 'Warranty' })
        .expect(200);
      expect(await updatedAt(editor, productId)).toBe(before);

      const response = await http()
        .patch(`/products/${productId}/documents/${document.id}`)
        .set(editor)
        .send({ title: ' Warranty · 5 years ' })
        .expect(200);
      expect(response.body).toEqual({
        ...document,
        title: 'Warranty · 5 years',
      });
      expect(await updatedAt(editor, productId)).not.toBe(before);
    });

    it('asks for a title, and limits its length', async () => {
      const { editor, productId } = await draftProduct();
      const document = (await upload(editor, productId, 'warranty').expect(201))
        .body as ProductDocument;
      const url = `/products/${productId}/documents/${document.id}`;

      const blank = await http()
        .patch(url)
        .set(editor)
        .send({ title: '  ' })
        .expect(400);
      expect((blank.body as ErrorBody).errors).toEqual([
        { path: 'title', message: 'Enter a title.' },
      ]);
      const long = await http()
        .patch(url)
        .set(editor)
        .send({ title: 'x'.repeat(121) })
        .expect(400);
      expect((long.body as ErrorBody).errors).toEqual([
        { path: 'title', message: 'Use at most 120 characters.' },
      ]);
    });
  });

  describe('removing', () => {
    it('empties the slot', async () => {
      const { editor, productId } = await draftProduct();
      const document = (await upload(editor, productId, 'warranty').expect(201))
        .body as ProductDocument;
      const url = `/products/${productId}/documents/${document.id}`;

      await http().delete(url).set(editor).expect(204);

      expect(await list(editor, productId)).toEqual([]);
      const again = await http().delete(url).set(editor).expect(404);
      expect((again.body as ErrorBody).detail).toBe('Document not found.');
    });

    it('doesn’t reach another product’s document', async () => {
      const first = await draftProduct();
      const second = await draftProduct(first.organizationId);
      const document = (
        await upload(first.editor, first.productId, 'warranty').expect(201)
      ).body as ProductDocument;
      const url = `/products/${second.productId}/documents/${document.id}`;

      await http()
        .patch(url)
        .set(second.editor)
        .send({ title: 'Taken over' })
        .expect(404);
      await http().delete(url).set(second.editor).expect(404);
    });
  });
});
