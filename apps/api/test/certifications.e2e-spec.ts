import { createHash } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/create-test-app.js';
import {
  bearerFor,
  createOrganization,
  createUser,
} from './support/fixtures.js';

type Headers = { Authorization: string };
type ErrorBody = {
  detail: string;
  errors?: { path: string; message: string }[];
};
type Certification = {
  id: string;
  name: string;
  issuingAuthority: string;
  issueDate: string;
  expiryDate: string | null;
  status: 'valid' | 'expired';
  file: {
    id: string;
    name: string;
    contentType: string;
    sizeBytes: number;
    url: string;
  };
};

const MB = 1024 * 1024;

/** A minimal PDF: the type is detected from the leading "%PDF-". */
function pdf(text = 'GRS scope certificate'): Buffer {
  return Buffer.from(
    `%PDF-1.4\n1 0 obj << /Type /Catalog /Title (${text}) >> endobj\n` +
      'trailer << /Root 1 0 R >>\n%%EOF\n',
  );
}
const PDF = pdf();
/** A real 1×1 PNG. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

const GRS = {
  name: 'Global Recycled Standard (GRS)',
  issuingAuthority: 'Textile Exchange',
  issueDate: '2026-06-10',
  // Far ahead, so the certification stays valid whenever the tests run.
  expiryDate: '2099-06-09',
};

const UPLOADS = process.env['UPLOADS_DIR'] ?? '';

/** Stored PDFs on the test disk. */
function storedPdfs(): number {
  const folder = join(UPLOADS, 'pdfs');
  return existsSync(folder) ? readdirSync(folder).length : 0;
}

describe('Certifications (e2e)', () => {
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
    return { organizationId: orgId, editor, productId: product.id };
  }

  function add(
    headers: Headers,
    productId: string,
    fields: Record<string, string> = GRS,
    file: Buffer | null = PDF,
    filename = 'grs-scope-certificate.pdf',
  ) {
    let call = http()
      .post(`/products/${productId}/certifications`)
      .set(headers);
    for (const [name, value] of Object.entries(fields)) {
      call = call.field(name, value);
    }
    return file
      ? call.attach('file', file, { filename, contentType: 'application/pdf' })
      : call;
  }

  function edit(
    headers: Headers,
    productId: string,
    certificationId: string,
    fields: Record<string, string>,
    file?: Buffer,
  ) {
    let call = http()
      .patch(`/products/${productId}/certifications/${certificationId}`)
      .set(headers);
    for (const [name, value] of Object.entries(fields)) {
      call = call.field(name, value);
    }
    return file
      ? call.attach('file', file, {
          filename: 'grs-2027.pdf',
          contentType: 'application/pdf',
        })
      : call;
  }

  async function updatedAt(headers: Headers, productId: string) {
    const response = await http()
      .get(`/products/${productId}`)
      .set(headers)
      .expect(200);
    return (response.body as { updatedAt: string }).updatedAt;
  }

  describe('adding', () => {
    it('stores the certification and its PDF, and lists it', async () => {
      const { editor, productId } = await draftProduct();

      const response = await add(editor, productId, {
        ...GRS,
        name: '  Global Recycled Standard (GRS) ',
      }).expect(201);

      const certification = response.body as Certification;
      expect(certification).toEqual({
        id: expect.any(String),
        ...GRS,
        status: 'valid',
        file: {
          id: expect.any(String),
          name: 'grs-scope-certificate.pdf',
          contentType: 'application/pdf',
          sizeBytes: PDF.length,
          url: `/files/${certification.file.id}`,
        },
      });
      const row = await prisma.file.findUniqueOrThrow({
        where: { id: certification.file.id },
      });
      expect(row.storageKey).toMatch(/^pdfs\/[0-9a-f-]{36}\.pdf$/);
      expect(row.sha256).toBe(createHash('sha256').update(PDF).digest('hex'));

      const list = await http()
        .get(`/products/${productId}/certifications`)
        .set(editor)
        .expect(200);
      expect(list.body).toEqual({ data: [certification] });

      const served = await http()
        .get(certification.file.url)
        .set(editor)
        .expect(200);
      expect(served.headers['content-type']).toBe('application/pdf');
      expect(served.headers['content-disposition']).toMatch(/^inline;/);
    });

    it('takes a missing or blank expiry date as "doesn’t expire"', async () => {
      const { editor, productId } = await draftProduct();
      const { expiryDate: _left, ...withoutExpiry } = GRS;

      const missing = await add(editor, productId, withoutExpiry).expect(201);
      const blank = await add(editor, productId, {
        ...GRS,
        expiryDate: '',
      }).expect(201);

      for (const response of [missing, blank]) {
        expect(response.body).toMatchObject({
          expiryDate: null,
          status: 'valid',
        });
      }
    });

    it('accepts an expiry date on the issue date', async () => {
      const { editor, productId } = await draftProduct();

      const response = await add(editor, productId, {
        ...GRS,
        expiryDate: GRS.issueDate,
      }).expect(201);

      expect(response.body).toMatchObject({
        issueDate: '2026-06-10',
        expiryDate: '2026-06-10',
      });
    });

    it('marks a certification expired once its expiry date has passed', async () => {
      const { editor, productId } = await draftProduct();
      const response = await add(editor, productId, {
        name: 'OEKO-TEX STANDARD 100',
        issuingAuthority: 'OEKO-TEX Service GmbH',
        issueDate: '2019-11-18',
        expiryDate: '2020-11-17',
      }).expect(201);
      expect((response.body as Certification).status).toBe('expired');
    });

    it('lists the order the certifications were added in', async () => {
      const { editor, productId } = await draftProduct();
      for (const name of ['bluesign PRODUCT', 'OEKO-TEX', 'GRS']) {
        await add(editor, productId, { ...GRS, name }).expect(201);
      }
      const list = await http()
        .get(`/products/${productId}/certifications`)
        .set(editor)
        .expect(200);
      expect(
        (list.body as { data: Certification[] }).data.map((c) => c.name),
      ).toEqual(['bluesign PRODUCT', 'OEKO-TEX', 'GRS']);
    });

    it('saves nothing when today’s date can’t be read, so no certificate points at a deleted PDF', async () => {
      const { editor, productId } = await draftProduct();
      // The organization's time zone (for "today") can't be read: a lost
      // connection, say. A failed request deletes its uploaded PDF.
      const timezone = vi
        .spyOn(prisma.organization, 'findUniqueOrThrow')
        .mockRejectedValueOnce(new Error('connection lost'));

      await add(editor, productId).expect(500);
      timezone.mockRestore();

      const list = await http()
        .get(`/products/${productId}/certifications`)
        .set(editor)
        .expect(200);
      expect((list.body as { data: Certification[] }).data).toEqual([]);
    });

    it('keeps the old PDF when a new one can’t be saved for the same reason', async () => {
      const { editor, productId } = await draftProduct();
      const added = await add(editor, productId).expect(201);
      const { id, file } = added.body as Certification;
      const timezone = vi
        .spyOn(prisma.organization, 'findUniqueOrThrow')
        .mockRejectedValueOnce(new Error('connection lost'));

      await edit(editor, productId, id, {}, PDF).expect(500);
      timezone.mockRestore();

      const list = await http()
        .get(`/products/${productId}/certifications`)
        .set(editor)
        .expect(200);
      const [after] = (list.body as { data: Certification[] }).data;
      expect(after!.file.id).toBe(file.id);
      await http().get(file.url).set(editor).expect(200);
    });
  });

  describe('refusing', () => {
    it('refuses an expiry date before the issue date, and keeps no file', async () => {
      const { editor, productId } = await draftProduct();
      const before = storedPdfs();
      const files = await prisma.file.count();

      const response = await add(editor, productId, {
        ...GRS,
        expiryDate: '2026-06-01',
      }).expect(422);

      expect((response.body as ErrorBody).errors).toEqual([
        {
          path: 'expiryDate',
          message: 'The expiry date must be on or after the issue date.',
        },
      ]);
      expect(storedPdfs()).toBe(before);
      expect(await prisma.file.count()).toBe(files);
    });

    it('lists every error with the form at once', async () => {
      const { editor, productId } = await draftProduct();

      const response = await add(
        editor,
        productId,
        { name: ' ', issueDate: '10/06/2026' },
        null,
      ).expect(400);

      expect((response.body as ErrorBody).errors).toEqual(
        expect.arrayContaining([
          { path: 'file', message: 'Choose a file to upload.' },
          { path: 'name', message: 'Enter the certification name.' },
          {
            path: 'issuingAuthority',
            message: 'Enter the issuing authority.',
          },
          { path: 'issueDate', message: 'Use a date like 2026-06-10.' },
        ]),
      );
    });

    it('asks for the issue date when it is missing', async () => {
      const { editor, productId } = await draftProduct();
      const { issueDate: _left, ...withoutIssue } = GRS;
      const response = await add(editor, productId, withoutIssue).expect(400);
      expect((response.body as ErrorBody).errors).toEqual([
        { path: 'issueDate', message: 'Enter the issue date.' },
      ]);
    });

    it('refuses a file that isn’t a PDF, whatever the client claims', async () => {
      const { editor, productId } = await draftProduct();
      const before = storedPdfs();

      const response = await add(
        editor,
        productId,
        GRS,
        PNG,
        'certificate.pdf',
      ).expect(415);

      expect((response.body as ErrorBody).detail).toBe(
        'Only PDF files are accepted.',
      );
      expect(storedPdfs()).toBe(before);
    });

    it('refuses a PDF over 20 MB', async () => {
      const { editor, productId } = await draftProduct();
      const before = storedPdfs();
      const big = Buffer.concat([PDF, Buffer.alloc(20 * MB)]);

      const response = await add(editor, productId, GRS, big).expect(413);

      expect((response.body as ErrorBody).detail).toBe(
        'PDFs can be up to 20 MB.',
      );
      expect(storedPdfs()).toBe(before);
    });
  });

  describe('editing', () => {
    it('changes the fields sent, and the product only when something changed', async () => {
      const { editor, productId } = await draftProduct();
      const added = (await add(editor, productId).expect(201))
        .body as Certification;
      const before = await updatedAt(editor, productId);

      const same = await edit(editor, productId, added.id, {
        name: GRS.name,
        issueDate: GRS.issueDate,
      }).expect(200);
      expect(same.body).toEqual(added);
      expect(await updatedAt(editor, productId)).toBe(before);

      const changed = await edit(editor, productId, added.id, {
        name: 'GRS 4.0',
        expiryDate: '',
      }).expect(200);
      expect(changed.body).toEqual({
        ...added,
        name: 'GRS 4.0',
        expiryDate: null,
      });
      expect(await updatedAt(editor, productId)).not.toBe(before);
    });

    it('replaces the PDF, and keeps the old one for published passports', async () => {
      const { editor, productId } = await draftProduct();
      const added = (await add(editor, productId).expect(201))
        .body as Certification;
      const renewed = pdf('GRS 2027');

      const response = await edit(
        editor,
        productId,
        added.id,
        {},
        renewed,
      ).expect(200);

      const edited = response.body as Certification;
      expect(edited.file).toMatchObject({
        name: 'grs-2027.pdf',
        sizeBytes: renewed.length,
      });
      expect(edited.file.id).not.toBe(added.file.id);
      await http().get(added.file.url).set(editor).expect(200);
    });

    it('checks a new expiry date against the saved issue date', async () => {
      const { editor, productId } = await draftProduct();
      const added = (await add(editor, productId).expect(201))
        .body as Certification;
      const before = storedPdfs();

      const response = await edit(
        editor,
        productId,
        added.id,
        { expiryDate: '2026-01-01' },
        pdf('too early'),
      ).expect(422);

      expect((response.body as ErrorBody).errors).toEqual([
        {
          path: 'expiryDate',
          message: 'The expiry date must be on or after the issue date.',
        },
      ]);
      expect(storedPdfs()).toBe(before);
    });
  });

  describe('removing', () => {
    it('removes a certification', async () => {
      const { editor, productId } = await draftProduct();
      const added = (await add(editor, productId).expect(201))
        .body as Certification;

      await http()
        .delete(`/products/${productId}/certifications/${added.id}`)
        .set(editor)
        .expect(204);

      const list = await http()
        .get(`/products/${productId}/certifications`)
        .set(editor)
        .expect(200);
      expect(list.body).toEqual({ data: [] });
      const again = await http()
        .delete(`/products/${productId}/certifications/${added.id}`)
        .set(editor)
        .expect(404);
      expect((again.body as ErrorBody).detail).toBe('Certification not found.');
    });

    it('doesn’t reach another product’s certification', async () => {
      const first = await draftProduct();
      const second = await draftProduct(first.organizationId);
      const added = (await add(first.editor, first.productId).expect(201))
        .body as Certification;

      await edit(second.editor, second.productId, added.id, {
        name: 'Taken over',
      }).expect(404);
      await http()
        .delete(`/products/${second.productId}/certifications/${added.id}`)
        .set(second.editor)
        .expect(404);
    });

    it('doesn’t list another organization’s product', async () => {
      const mine = await draftProduct();
      const theirs = await draftProduct();
      await http()
        .get(`/products/${theirs.productId}/certifications`)
        .set(mine.editor)
        .expect(404);
    });
  });

  describe('the files table', () => {
    it('allows PDFs up to 20 MB and keeps images at 5 MB', async () => {
      const organization = await createOrganization(prisma);
      const user = await createUser(prisma, organization.id);
      const row = (mimeType: string, sizeBytes: number) => ({
        organizationId: organization.id,
        storageKey: `check/${Math.random()}`,
        originalName: 'file',
        mimeType,
        sizeBytes,
        sha256: '0'.repeat(64),
        uploadedById: user.id,
      });

      await prisma.file.create({ data: row('application/pdf', 20 * MB) });
      await expect(
        prisma.file.create({ data: row('application/pdf', 20 * MB + 1) }),
      ).rejects.toThrow();
      await expect(
        prisma.file.create({ data: row('image/png', 6 * MB) }),
      ).rejects.toThrow();
      await expect(
        prisma.file.create({ data: row('text/html', 10) }),
      ).rejects.toThrow();
    });
  });

  describe('the certifications table', () => {
    it('allows an expiry on the issue date, not before it', async () => {
      const { editor, productId } = await draftProduct();
      const added = (await add(editor, productId).expect(201))
        .body as Certification;
      const row = (expiryDate: string) => ({
        productId,
        name: GRS.name,
        issuingAuthority: GRS.issuingAuthority,
        issueDate: new Date('2026-06-10'),
        expiryDate: new Date(expiryDate),
        fileId: added.file.id,
      });

      await prisma.certification.create({ data: row('2026-06-10') });
      await expect(
        prisma.certification.create({ data: row('2026-06-09') }),
      ).rejects.toThrow();
    });
  });
});
