import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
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
type Organization = {
  id: string;
  name: string;
  slug: string;
  website: string | null;
  brandColor: string | null;
  timezone: string;
  logo: {
    id: string;
    name: string;
    contentType: string;
    sizeBytes: number;
    url: string;
  } | null;
  publicBaseUrl: string;
};

/** A real 1×1 PNG. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const PDF = Buffer.from('%PDF-1.4\ntrailer << >>\n%%EOF\n');

const UPLOADS = process.env['UPLOADS_DIR'] ?? '';

/** Stored images on the test disk. */
function storedImages(): number {
  const folder = join(UPLOADS, 'images');
  return existsSync(folder) ? readdirSync(folder).length : 0;
}

describe('Organization (e2e)', () => {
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

  /** A fresh organization with an administrator and an editor signed in. */
  async function organization() {
    const org = await createOrganization(prisma);
    return {
      org,
      admin: await bearerFor(app, prisma, org.id, 'ADMIN'),
      editor: await bearerFor(app, prisma, org.id, 'EDITOR'),
    };
  }

  async function get(headers: Headers) {
    const response = await http().get('/organization').set(headers).expect(200);
    return response.body as Organization;
  }

  function uploadLogo(headers: Headers, file = PNG, filename = 'logo.png') {
    return http()
      .post('/organization/logo')
      .set(headers)
      .attach('file', file, { filename, contentType: 'image/png' });
  }

  describe('GET /organization', () => {
    it('shows everyone signed in their own organization', async () => {
      const { org, editor } = await organization();
      const other = await organization();

      expect(await get(editor)).toEqual({
        id: org.id,
        name: 'Test Org',
        slug: org.slug,
        website: null,
        brandColor: null,
        timezone: 'UTC',
        logo: null,
        publicBaseUrl: app.get(ConfigService).get<string>('PUBLIC_BASE_URL'),
      });
      expect((await get(other.editor)).id).toBe(other.org.id);
    });

    it('needs a signed-in user', async () => {
      await http().get('/organization').expect(401);
    });
  });

  describe('PATCH /organization', () => {
    it('saves what is sent and leaves the rest', async () => {
      const { admin, editor } = await organization();

      const response = await http()
        .patch('/organization')
        .set(admin)
        .send({
          name: '  Nordvik Outdoor ',
          website: 'https://nordvik.example',
          brandColor: '#2f3281',
          timezone: 'Europe/Rome',
        })
        .expect(200);

      expect(response.body).toMatchObject({
        name: 'Nordvik Outdoor',
        website: 'https://nordvik.example',
        brandColor: '#2F3281',
        timezone: 'Europe/Rome',
      });
      await http()
        .patch('/organization')
        .set(admin)
        .send({ timezone: 'Asia/Kolkata' })
        .expect(200);
      expect(await get(editor)).toMatchObject({
        name: 'Nordvik Outdoor',
        website: 'https://nordvik.example',
        timezone: 'Asia/Kolkata',
      });
      const me = await http().get('/auth/me').set(editor).expect(200);
      expect(
        (me.body as { organization: { name: string } }).organization.name,
      ).toBe('Nordvik Outdoor');
    });

    it('clears the website and brand colour when they are emptied', async () => {
      const { admin } = await organization();
      await http()
        .patch('/organization')
        .set(admin)
        .send({ website: 'https://nordvik.example', brandColor: '#2F3281' })
        .expect(200);

      const response = await http()
        .patch('/organization')
        .set(admin)
        .send({ website: '', brandColor: null })
        .expect(200);

      expect(response.body).toMatchObject({ website: null, brandColor: null });
    });

    it('says what is wrong with each field and changes nothing', async () => {
      const { admin } = await organization();

      const response = await http()
        .patch('/organization')
        .set(admin)
        .send({
          name: '   ',
          website: 'nordvik.example',
          brandColor: 'navy',
          timezone: '+05:00',
        })
        .expect(400);

      expect((response.body as ErrorBody).errors).toEqual([
        { path: 'name', message: 'Enter the organization’s name.' },
        {
          path: 'website',
          message: 'Use a web address like https://nordvik.example.',
        },
        { path: 'brandColor', message: 'Use a colour like #2F3281.' },
        { path: 'timezone', message: 'Choose a time zone from the list.' },
      ]);
      expect(await get(admin)).toMatchObject({
        name: 'Test Org',
        timezone: 'UTC',
      });
    });

    it('is for administrators only', async () => {
      const { editor } = await organization();

      await http()
        .patch('/organization')
        .set(editor)
        .send({ name: 'Taken over' })
        .expect(403);

      expect((await get(editor)).name).toBe('Test Org');
    });
  });

  describe('the logo', () => {
    it('is set, served, replaced and removed, keeping each file', async () => {
      const { org, admin, editor } = await organization();

      const first = await uploadLogo(admin).expect(200);
      const logo = (first.body as Organization).logo;
      expect(logo).toEqual({
        id: expect.any(String),
        name: 'logo.png',
        contentType: 'image/png',
        sizeBytes: PNG.length,
        url: `/files/${logo?.id}`,
      });
      const served = await http()
        .get(logo?.url ?? '')
        .set(editor)
        .expect(200);
      expect(served.headers['content-type']).toBe('image/png');

      const second = await uploadLogo(admin, PNG, 'logo-2026.png').expect(200);
      expect((second.body as Organization).logo?.name).toBe('logo-2026.png');

      await http().delete('/organization/logo').set(admin).expect(204);
      expect((await get(editor)).logo).toBeNull();
      // Both files stay: a published passport may show either.
      expect(
        await prisma.file.count({ where: { organizationId: org.id } }),
      ).toBe(2);
    });

    it('removing a logo that is not there changes nothing', async () => {
      const { org, admin } = await organization();
      const before = await prisma.organization.findUniqueOrThrow({
        where: { id: org.id },
      });

      await http().delete('/organization/logo').set(admin).expect(204);

      const after = await prisma.organization.findUniqueOrThrow({
        where: { id: org.id },
      });
      expect(after.updatedAt).toEqual(before.updatedAt);
    });

    it('refuses a file that is not an image, keeping nothing', async () => {
      const { admin } = await organization();
      const stored = storedImages();

      const response = await uploadLogo(admin, PDF, 'logo.png').expect(415);

      expect((response.body as ErrorBody).detail).toBe(
        'Use a JPEG, PNG or WebP image.',
      );
      expect(storedImages()).toBe(stored);
      expect((await get(admin)).logo).toBeNull();
    });

    it('needs a file', async () => {
      const { admin } = await organization();

      const response = await http()
        .post('/organization/logo')
        .set(admin)
        .field('note', 'no file')
        .expect(400);

      expect((response.body as ErrorBody).errors).toEqual([
        { path: 'file', message: 'Choose a file to upload.' },
      ]);
    });

    it('is for administrators only, and an editor’s file is not kept', async () => {
      const { editor } = await organization();
      const stored = storedImages();

      await uploadLogo(editor).expect(403);
      await http().delete('/organization/logo').set(editor).expect(403);

      expect(storedImages()).toBe(stored);
    });
  });
});
