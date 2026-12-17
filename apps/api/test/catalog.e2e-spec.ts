import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/create-test-app.js';
import { bearerFor, createOrganization } from './support/fixtures.js';

describe('Catalog (e2e)', () => {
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

  /** A fresh organization with an admin and an editor signed in. */
  async function organizationWithPeople() {
    const organization = await createOrganization(prisma);
    return {
      organization,
      admin: await bearerFor(app, prisma, organization.id, 'ADMIN'),
      editor: await bearerFor(app, prisma, organization.id, 'EDITOR'),
    };
  }

  describe('GET /countries', () => {
    beforeAll(async () => {
      await prisma.country.createMany({
        data: [
          { code: 'IT', name: 'Italy' },
          { code: 'AT', name: 'Austria' },
          { code: 'NO', name: 'Norway' },
        ],
        skipDuplicates: true,
      });
    });

    it('lists countries sorted by name, cacheable by the browser', async () => {
      const { editor } = await organizationWithPeople();

      const response = await http().get('/countries').set(editor).expect(200);

      const codes = (response.body as { data: { code: string }[] }).data.map(
        (country) => country.code,
      );
      expect(codes).toEqual(expect.arrayContaining(['AT', 'IT', 'NO']));
      expect(codes.indexOf('AT')).toBeLessThan(codes.indexOf('IT'));
      expect(codes.indexOf('IT')).toBeLessThan(codes.indexOf('NO'));
      expect(response.headers['cache-control']).toBe('private, max-age=86400');
    });

    it('needs a signed-in user', async () => {
      await http().get('/countries').expect(401);
    });
  });

  describe('GET /categories', () => {
    it('lists active categories in the order added, then archived ones, newest first', async () => {
      const { organization, editor } = await organizationWithPeople();
      const at = (minute: number) =>
        new Date(Date.UTC(2026, 11, 1, 10, minute));
      await prisma.category.createMany({
        data: [
          {
            organizationId: organization.id,
            name: 'Footwear',
            createdAt: at(2),
          },
          {
            organizationId: organization.id,
            name: 'Apparel',
            createdAt: at(1),
          },
          {
            organizationId: organization.id,
            name: 'Gloves',
            createdAt: at(3),
            deletedAt: at(10),
          },
          {
            organizationId: organization.id,
            name: 'Hats',
            createdAt: at(4),
            deletedAt: at(20),
          },
        ],
      });

      const response = await http().get('/categories').set(editor).expect(200);

      const body = response.body as {
        data: { name: string; archivedAt: string | null }[];
      };
      expect(body.data.map((category) => category.name)).toEqual([
        'Apparel',
        'Footwear',
        'Hats',
        'Gloves',
      ]);
      expect(body.data[0]).toEqual({
        id: expect.any(String),
        name: 'Apparel',
        createdAt: '2026-12-01T10:01:00.000Z',
        productCount: 0,
        archivedAt: null,
      });
      expect(body.data[2].archivedAt).toBe('2026-12-01T10:20:00.000Z');
    });

    it('counts each category’s live products', async () => {
      const { organization, admin, editor } = await organizationWithPeople();
      const apparel = await prisma.category.create({
        data: { organizationId: organization.id, name: 'Apparel' },
      });
      const add = (sku: string) =>
        http()
          .post('/products')
          .set(editor)
          .send({
            name: 'Jacket',
            sku,
            serialNumber: 'S',
            categoryId: apparel.id,
          })
          .expect(201);
      await add('A');
      const deleted = await add('B');
      await http()
        .delete(`/products/${(deleted.body as { id: string }).id}`)
        .set(admin)
        .expect(204);

      const response = await http().get('/categories').set(editor).expect(200);

      expect(response.body).toMatchObject({
        data: [{ name: 'Apparel', productCount: 1 }],
      });
    });

    it('shows only the signed-in user’s organization', async () => {
      const other = await createOrganization(prisma);
      await prisma.category.create({
        data: { organizationId: other.id, name: 'Not yours' },
      });
      const { editor } = await organizationWithPeople();

      const response = await http().get('/categories').set(editor).expect(200);

      expect(response.body).toEqual({ data: [] });
    });
  });

  describe('POST /categories', () => {
    it('adds a category, tidying the spaces in its name', async () => {
      const { admin } = await organizationWithPeople();

      const response = await http()
        .post('/categories')
        .set(admin)
        .send({ name: '  Camp   Kitchen ' })
        .expect(201);

      expect(response.body).toMatchObject({
        name: 'Camp Kitchen',
        archivedAt: null,
      });
    });

    it('refuses editors', async () => {
      const { editor } = await organizationWithPeople();

      const response = await http()
        .post('/categories')
        .set(editor)
        .send({ name: 'Headwear' })
        .expect(403);

      expect(response.body).toMatchObject({ status: 403, title: 'Forbidden' });
    });

    it('asks for a name', async () => {
      const { admin } = await organizationWithPeople();

      const response = await http()
        .post('/categories')
        .set(admin)
        .send({ name: '   ' })
        .expect(400);

      expect(response.body).toMatchObject({
        errors: [{ path: 'name', message: 'Enter a name.' }],
      });
    });

    it('refuses a name an active category has, ignoring case', async () => {
      const { admin } = await organizationWithPeople();
      await http()
        .post('/categories')
        .set(admin)
        .send({ name: 'Footwear' })
        .expect(201);

      const response = await http()
        .post('/categories')
        .set(admin)
        .send({ name: 'footwear' })
        .expect(409);

      const message = 'A category named “Footwear” already exists.';
      expect(response.body).toMatchObject({
        status: 409,
        type: 'urn:dpp:error:duplicate',
        detail: message,
        errors: [{ path: 'name', message }],
      });
    });

    it('is held by the database too: a name in another case can’t slip past at the same moment', async () => {
      // Two requests at once can both pass the service's check before either
      // saves; then only the database's unique index stands between them.
      const { organization } = await organizationWithPeople();
      const organizationId = organization.id;
      await prisma.category.create({
        data: { organizationId, name: 'Footwear' },
      });

      await expect(
        prisma.category.create({ data: { organizationId, name: 'FOOTWEAR' } }),
      ).rejects.toMatchObject({ code: 'P2002' });
      // An archived category holds no name, in any case.
      await prisma.category.create({
        data: { organizationId, name: 'Hats', deletedAt: new Date() },
      });
      await prisma.category.create({ data: { organizationId, name: 'HATS' } });
    });

    it('lets an archived category’s name be used again', async () => {
      const { admin } = await organizationWithPeople();
      const first = await http()
        .post('/categories')
        .set(admin)
        .send({ name: 'Gloves' })
        .expect(201);
      const { id } = first.body as { id: string };
      await http().delete(`/categories/${id}`).set(admin).expect(204);

      await http()
        .post('/categories')
        .set(admin)
        .send({ name: 'Gloves' })
        .expect(201);
    });
  });

  describe('PATCH /categories/:id', () => {
    async function withCategories(...names: string[]) {
      const people = await organizationWithPeople();
      const ids: string[] = [];
      for (const name of names) {
        const response = await http()
          .post('/categories')
          .set(people.admin)
          .send({ name })
          .expect(201);
        ids.push((response.body as { id: string }).id);
      }
      return { ...people, ids };
    }

    it('renames a category', async () => {
      const { admin, ids } = await withCategories('Backpacks');

      const response = await http()
        .patch(`/categories/${ids[0]}`)
        .set(admin)
        .send({ name: 'Backpacks & Bags' })
        .expect(200);

      expect(response.body).toMatchObject({
        id: ids[0],
        name: 'Backpacks & Bags',
      });
    });

    it('allows changing only the case of the name', async () => {
      const { admin, ids } = await withCategories('camp kitchen');

      const response = await http()
        .patch(`/categories/${ids[0]}`)
        .set(admin)
        .send({ name: 'Camp Kitchen' })
        .expect(200);

      expect(response.body).toMatchObject({ name: 'Camp Kitchen' });
    });

    it('refuses a name another active category has', async () => {
      const { admin, ids } = await withCategories(
        'Backpacks & Bags',
        'Footwear',
      );

      const response = await http()
        .patch(`/categories/${ids[0]}`)
        .set(admin)
        .send({ name: 'Footwear' })
        .expect(409);

      expect(response.body).toMatchObject({
        errors: [
          {
            path: 'name',
            message: 'A category named “Footwear” already exists.',
          },
        ],
      });
    });

    it('refuses archived categories', async () => {
      const { admin, ids } = await withCategories('Gloves');
      await http().delete(`/categories/${ids[0]}`).set(admin).expect(204);

      const response = await http()
        .patch(`/categories/${ids[0]}`)
        .set(admin)
        .send({ name: 'Mittens' })
        .expect(409);

      expect(response.body).toMatchObject({ type: 'urn:dpp:error:conflict' });
    });

    it('answers 404 for another organization’s category, 400 for a malformed id', async () => {
      const { ids } = await withCategories('Footwear');
      const { admin: outsider } = await organizationWithPeople();

      await http()
        .patch(`/categories/${ids[0]}`)
        .set(outsider)
        .send({ name: 'Mine now' })
        .expect(404);
      await http()
        .patch('/categories/not-a-uuid')
        .set(outsider)
        .send({ name: 'Mine now' })
        .expect(400);
    });

    it('refuses editors', async () => {
      const { editor, ids } = await withCategories('Footwear');

      await http()
        .patch(`/categories/${ids[0]}`)
        .set(editor)
        .send({ name: 'Shoes' })
        .expect(403);
    });
  });

  describe('DELETE /categories/:id', () => {
    it('archives the category; doing it again changes nothing', async () => {
      const { admin } = await organizationWithPeople();
      const created = await http()
        .post('/categories')
        .set(admin)
        .send({ name: 'Footwear' })
        .expect(201);
      const { id } = created.body as { id: string };

      await http().delete(`/categories/${id}`).set(admin).expect(204);
      const afterFirst = await prisma.category.findUniqueOrThrow({
        where: { id },
      });
      await http().delete(`/categories/${id}`).set(admin).expect(204);
      const afterSecond = await prisma.category.findUniqueOrThrow({
        where: { id },
      });

      expect(afterFirst.deletedAt).toBeInstanceOf(Date);
      expect(afterSecond.deletedAt).toEqual(afterFirst.deletedAt);
    });

    it('refuses editors and other organizations', async () => {
      const { admin, editor } = await organizationWithPeople();
      const created = await http()
        .post('/categories')
        .set(admin)
        .send({ name: 'Footwear' })
        .expect(201);
      const { id } = created.body as { id: string };
      const { admin: outsider } = await organizationWithPeople();

      await http().delete(`/categories/${id}`).set(editor).expect(403);
      await http().delete(`/categories/${id}`).set(outsider).expect(404);
    });
  });
});
