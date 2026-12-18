import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  DEFAULT_CATEGORIES,
  ORGANIZATION,
} from '../prisma/data/organization.js';
import { SEED_PRODUCTS } from '../prisma/data/products.js';
import { seedSamples } from '../prisma/demo/seed-samples.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/create-test-app.js';
import { createUser } from './support/fixtures.js';

const UPLOADS = process.env['UPLOADS_DIR'] ?? '';

describe('The seed’s sample products and demo (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  /** An organization as the seed sets it up: its categories and an admin. */
  async function seededOrganization() {
    const organization = await prisma.organization.create({
      data: { ...ORGANIZATION, slug: `test-${randomUUID()}` },
    });
    await prisma.category.createMany({
      data: DEFAULT_CATEGORIES.map((name) => ({
        organizationId: organization.id,
        name,
      })),
    });
    const admin = await createUser(prisma, organization.id, { role: 'ADMIN' });
    return { organizationId: organization.id, adminId: admin.id };
  }

  /** A product of the organization's own, not one of the samples. */
  async function ownProduct(
    ids: { organizationId: string; adminId: string },
    deletedAt: Date | null = null,
  ) {
    const category = await prisma.category.findFirstOrThrow({
      where: { organizationId: ids.organizationId },
    });
    await prisma.product.create({
      data: {
        organizationId: ids.organizationId,
        categoryId: category.id,
        name: 'Our own jacket',
        sku: 'OWN-JKT-1',
        serialNumber: 'OWN-0001',
        createdById: ids.adminId,
        updatedById: ids.adminId,
        deletedAt,
      },
    });
  }

  function seed(ids: { organizationId: string; adminId: string }) {
    return seedSamples(prisma, { ...ids, uploadsDir: UPLOADS });
  }

  /** What the samples and the demo add up to. */
  async function contents(organizationId: string) {
    return {
      products: await prisma.product.count({ where: { organizationId } }),
      passports: await prisma.passport.count({ where: { organizationId } }),
      scans: await prisma.scanEvent.count({ where: { organizationId } }),
    };
  }

  it('gives a new organization the samples and the demo, and only once', async () => {
    const ids = await seededOrganization();

    await seed(ids);
    const first = await contents(ids.organizationId);
    expect(first).toMatchObject({
      products: SEED_PRODUCTS.length,
      passports: 8,
    });
    expect(first.scans).toBeGreaterThan(0);

    // The seed runs on every start of the stack: a second run adds nothing.
    await seed(ids);
    expect(await contents(ids.organizationId)).toEqual(first);
  });

  it('leaves an organization with a draft of its own alone', async () => {
    const ids = await seededOrganization();
    await ownProduct(ids);

    await seed(ids);

    expect(await contents(ids.organizationId)).toEqual({
      products: 1,
      passports: 0,
      scans: 0,
    });
  });

  it('finishes the demo when a first run stopped after the samples', async () => {
    const ids = await seededOrganization();
    // Only the sample products went in, as seedSamples' first step adds them.
    const categories = await prisma.category.findMany({
      where: { organizationId: ids.organizationId },
    });
    await prisma.product.createMany({
      data: SEED_PRODUCTS.map(({ category, productionDate, ...product }) => ({
        ...product,
        organizationId: ids.organizationId,
        categoryId: categories.find((c) => c.name === category)?.id ?? '',
        productionDate: productionDate ? new Date(productionDate) : null,
        createdById: ids.adminId,
        updatedById: ids.adminId,
      })),
    });

    await seed(ids);

    const finished = await contents(ids.organizationId);
    expect(finished).toMatchObject({
      products: SEED_PRODUCTS.length,
      passports: 8,
    });
    expect(finished.scans).toBeGreaterThan(0);
  });

  it('leaves an organization with a deleted product of its own alone', async () => {
    const ids = await seededOrganization();
    await ownProduct(ids, new Date());

    await seed(ids);

    expect(await contents(ids.organizationId)).toEqual({
      products: 1,
      passports: 0,
      scans: 0,
    });
  });
});
