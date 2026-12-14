import { createHash } from 'node:crypto';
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
type FileSummary = {
  id: string;
  name: string;
  contentType: string;
  sizeBytes: number;
  url: string;
};
type Image = {
  id: string;
  kind: 'cover' | 'gallery';
  altText: string | null;
  file: FileSummary;
};
type Images = { cover: Image | null; gallery: Image[] };

/** A real 1×1 PNG. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
/** A WebP header: the type is detected from these bytes alone. */
const WEBP = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.from([0x1a, 0, 0, 0]),
  Buffer.from('WEBPVP8 '),
  Buffer.alloc(24),
]);
const SVG = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
);

const UPLOADS = process.env['UPLOADS_DIR'] ?? '';

/** Stored images on the test disk (the storage's own bookkeeping excluded). */
function storedImages(): number {
  const folder = join(UPLOADS, 'images');
  return existsSync(folder) ? readdirSync(folder).length : 0;
}

describe('Images and files (e2e)', () => {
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
    return { organizationId: organization.id, editor, productId: product.id };
  }

  function upload(
    headers: Headers,
    productId: string,
    kind: string,
    file: Buffer = PNG,
    filename = 'front.png',
  ) {
    return http()
      .post(`/products/${productId}/images`)
      .set(headers)
      .field('kind', kind)
      .attach('file', file, { filename, contentType: 'image/png' });
  }

  async function gallery(headers: Headers, productId: string, count: number) {
    const images: Image[] = [];
    for (let i = 0; i < count; i++) {
      const response = await upload(
        headers,
        productId,
        'gallery',
        PNG,
        `view-${i}.png`,
      ).expect(201);
      images.push(response.body as Image);
    }
    return images;
  }

  describe('uploading a cover', () => {
    it('stores the file, its metadata and the image, and shows it on the product', async () => {
      const { editor, productId } = await draftProduct();

      const response = await http()
        .post(`/products/${productId}/images`)
        .set(editor)
        .field('kind', 'cover')
        .field('altText', '  Glacier-blue shell jacket, front view ')
        .attach('file', PNG, {
          filename: 'arctic-trail-front.png',
          contentType: 'image/png',
        })
        .expect(201);

      const cover = response.body as Image;
      expect(cover).toMatchObject({
        kind: 'cover',
        altText: 'Glacier-blue shell jacket, front view',
        file: {
          name: 'arctic-trail-front.png',
          contentType: 'image/png',
          sizeBytes: PNG.length,
          url: `/files/${cover.file.id}`,
        },
      });
      const row = await prisma.file.findUniqueOrThrow({
        where: { id: cover.file.id },
      });
      expect(row.sha256).toBe(createHash('sha256').update(PNG).digest('hex'));
      expect(row.storageKey).toMatch(/^images\/[0-9a-f-]{36}\.png$/);

      const images = await http()
        .get(`/products/${productId}/images`)
        .set(editor)
        .expect(200);
      expect(images.body).toEqual({ cover, gallery: [] });

      const product = await http()
        .get(`/products/${productId}`)
        .set(editor)
        .expect(200);
      expect(product.body.coverImage).toEqual({
        url: cover.file.url,
        altText: 'Glacier-blue shell jacket, front view',
      });
    });

    it('replaces the cover, and keeps the old file for published passports', async () => {
      const { editor, productId } = await draftProduct();
      const first = (await upload(editor, productId, 'cover').expect(201))
        .body as Image;

      const second = (
        await upload(editor, productId, 'cover', WEBP, 'back.webp').expect(201)
      ).body as Image;

      expect(second.file.contentType).toBe('image/webp');
      const images = await http()
        .get(`/products/${productId}/images`)
        .set(editor)
        .expect(200);
      expect((images.body as Images).cover?.id).toBe(second.id);
      await http().get(first.file.url).set(editor).expect(200);
    });

    it('keeps a non-ASCII file name', async () => {
      const { editor, productId } = await draftProduct();
      const response = await upload(
        editor,
        productId,
        'cover',
        PNG,
        'Jäckä – front.png',
      ).expect(201);
      expect((response.body as Image).file.name).toBe('Jäckä – front.png');
    });
  });

  describe('refusing files', () => {
    it('refuses SVG, whatever type the client claims, and stores nothing', async () => {
      const { editor, productId } = await draftProduct();
      const before = storedImages();
      const files = await prisma.file.count();

      const response = await upload(
        editor,
        productId,
        'cover',
        SVG,
        'logo.png',
      ).expect(415);

      expect((response.body as ErrorBody).detail).toBe(
        'Use a JPEG, PNG or WebP image.',
      );
      expect(storedImages()).toBe(before);
      expect(await prisma.file.count()).toBe(files);
    });

    it('refuses an image over 5 MB and stores nothing', async () => {
      const { editor, productId } = await draftProduct();
      const before = storedImages();
      const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);

      const response = await upload(editor, productId, 'cover', big).expect(
        413,
      );

      expect((response.body as ErrorBody).detail).toBe(
        'Images can be up to 5 MB.',
      );
      expect(storedImages()).toBe(before);
    });

    it('asks for a file when there is none', async () => {
      const { editor, productId } = await draftProduct();
      const response = await http()
        .post(`/products/${productId}/images`)
        .set(editor)
        .field('kind', 'cover')
        .expect(400);
      expect((response.body as ErrorBody).errors).toEqual([
        { path: 'file', message: 'Choose a file to upload.' },
      ]);
    });

    it('deletes the stored file when a field is wrong', async () => {
      const { editor, productId } = await draftProduct();
      const before = storedImages();

      const response = await upload(editor, productId, 'banner').expect(400);

      expect((response.body as ErrorBody).errors).toEqual([
        { path: 'kind', message: 'Choose cover or gallery.' },
      ]);
      expect(storedImages()).toBe(before);
    });

    it('deletes the stored file when the product doesn’t exist', async () => {
      const { editor } = await draftProduct();
      const before = storedImages();
      await upload(
        editor,
        '0b6f1c64-3c1e-4f4a-9a43-6f0d2f6f1a2b',
        'cover',
      ).expect(404);
      expect(storedImages()).toBe(before);
    });

    it('stops a gallery at 12 images', async () => {
      const { editor, productId } = await draftProduct();
      await gallery(editor, productId, 12);

      const response = await upload(editor, productId, 'gallery').expect(422);

      expect((response.body as ErrorBody).errors?.[0]?.path).toBe('file');
    });
  });

  describe('editing the gallery', () => {
    it('adds images last, reorders, edits alt text and removes', async () => {
      const { editor, productId } = await draftProduct();
      const [a, b, c] = await gallery(editor, productId, 3);
      if (!a || !b || !c) throw new Error('three images expected');

      const reordered = await http()
        .patch(`/products/${productId}/images/order`)
        .set(editor)
        .send({ imageIds: [c.id, a.id, b.id] })
        .expect(200);
      expect((reordered.body as Images).gallery.map((i) => i.id)).toEqual([
        c.id,
        a.id,
        b.id,
      ]);

      const renamed = await http()
        .patch(`/products/${productId}/images/${a.id}`)
        .set(editor)
        .send({ altText: '  Hood detail ' })
        .expect(200);
      expect((renamed.body as Image).altText).toBe('Hood detail');
      const cleared = await http()
        .patch(`/products/${productId}/images/${a.id}`)
        .set(editor)
        .send({ altText: '   ' })
        .expect(200);
      expect((cleared.body as Image).altText).toBeNull();

      await http()
        .delete(`/products/${productId}/images/${c.id}`)
        .set(editor)
        .expect(204);
      const images = await http()
        .get(`/products/${productId}/images`)
        .set(editor)
        .expect(200);
      expect((images.body as Images).gallery.map((i) => i.id)).toEqual([
        a.id,
        b.id,
      ]);

      // A new image goes after the others, even after a reorder.
      const d = (await upload(editor, productId, 'gallery').expect(201))
        .body as Image;
      const after = await http()
        .get(`/products/${productId}/images`)
        .set(editor)
        .expect(200);
      expect((after.body as Images).gallery.map((i) => i.id)).toEqual([
        a.id,
        b.id,
        d.id,
      ]);
    });

    it('refuses an order that doesn’t list every image once', async () => {
      const { editor, productId } = await draftProduct();
      const [a, b] = await gallery(editor, productId, 2);
      if (!a || !b) throw new Error('two images expected');

      for (const imageIds of [[a.id], [a.id, a.id], [a.id, b.id, b.id]]) {
        const response = await http()
          .patch(`/products/${productId}/images/order`)
          .set(editor)
          .send({ imageIds })
          .expect(422);
        expect((response.body as ErrorBody).errors?.[0]?.path).toBe('imageIds');
      }
    });

    it('records who edited the product', async () => {
      const { editor, productId } = await draftProduct();
      const before = await prisma.product.findUniqueOrThrow({
        where: { id: productId },
      });
      await upload(editor, productId, 'cover').expect(201);
      const after = await prisma.product.findUniqueOrThrow({
        where: { id: productId },
      });
      expect(after.updatedAt.getTime()).toBeGreaterThan(
        before.updatedAt.getTime(),
      );
    });

    it('answers 404 for an image of another product', async () => {
      const { editor, productId } = await draftProduct();
      const [image] = await gallery(editor, productId, 1);
      const other = await http()
        .post('/products')
        .set(editor)
        .send({
          name: 'Fjell 40L Hiking Backpack',
          sku: 'NVK-BPK-0408',
          serialNumber: 'NV0408-00001',
          categoryId: (
            await prisma.product.findUniqueOrThrow({ where: { id: productId } })
          ).categoryId,
        })
        .expect(201);
      await http()
        .delete(
          `/products/${(other.body as { id: string }).id}/images/${image?.id}`,
        )
        .set(editor)
        .expect(404);
    });
  });

  describe('GET /files/:id', () => {
    it('serves the file inline, privately cached, with its detected type', async () => {
      const { editor, productId } = await draftProduct();
      const cover = (await upload(editor, productId, 'cover').expect(201))
        .body as Image;

      const response = await http()
        .get(cover.file.url)
        .set(editor)
        .buffer(true)
        .parse((res, done) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => chunks.push(chunk));
          res.on('end', () => done(null, Buffer.concat(chunks)));
        })
        .expect(200);

      expect(response.headers['content-type']).toBe('image/png');
      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['cache-control']).toContain('private');
      expect(response.headers['content-disposition']).toMatch(/^inline/);
      expect(Buffer.compare(response.body as Buffer, PNG)).toBe(0);
    });

    it('hides another organization’s files, and needs a signed-in user', async () => {
      const { editor, productId } = await draftProduct();
      const cover = (await upload(editor, productId, 'cover').expect(201))
        .body as Image;
      const stranger = await bearerFor(
        app,
        prisma,
        (await createOrganization(prisma)).id,
        'ADMIN',
      );

      await http().get(cover.file.url).set(stranger).expect(404);
      await http().get(cover.file.url).expect(401);
      await http()
        .get(`/products/${productId}/images`)
        .set(stranger)
        .expect(404);
    });
  });
});
