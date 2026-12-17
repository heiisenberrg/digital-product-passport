import type { NestExpressApplication } from '@nestjs/platform-express';
import { recordSeededHistory } from '../prisma/demo/history.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/create-test-app.js';
import { createOrganization, createUser } from './support/fixtures.js';

describe('The seed’s audit history (e2e)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('logs what the seed made, as the audit log’s migration did, and only once', async () => {
    const { id: organizationId } = await createOrganization(prisma);
    const admin = await createUser(prisma, organizationId, { role: 'ADMIN' });
    const category = await prisma.category.create({
      data: { organizationId, name: 'Apparel' },
    });
    const createdAt = new Date('2026-11-01T09:00:00Z');
    const publishedAt = new Date('2026-11-02T10:00:00Z');
    // Written straight through Prisma, as the seed writes its demo.
    const product = await prisma.product.create({
      data: {
        organizationId,
        categoryId: category.id,
        name: 'Arctic Trail Shell Jacket',
        sku: 'NVK-JKT-2041',
        serialNumber: 'NV2041-00087',
        createdById: admin.id,
        updatedById: admin.id,
        createdAt,
      },
    });
    const passport = await prisma.passport.create({
      data: {
        organizationId,
        productId: product.id,
        firstPublishedAt: publishedAt,
      },
    });
    await prisma.passportVersion.create({
      data: {
        passportId: passport.id,
        version: 1,
        snapshot: {},
        contentHash: 'a'.repeat(64),
        publishedById: admin.id,
        publishedAt,
      },
    });

    await recordSeededHistory(prisma, organizationId);
    // The seed runs on every start of the stack: a second run adds nothing.
    await recordSeededHistory(prisma, organizationId);

    const entries = await prisma.auditLog.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'asc' },
      select: {
        action: true,
        actorId: true,
        entityType: true,
        entityId: true,
        entityName: true,
        details: true,
        createdAt: true,
      },
    });
    const logged = {
      actorId: admin.id,
      entityType: 'PRODUCT',
      entityId: product.id,
      entityName: 'Arctic Trail Shell Jacket',
    };
    expect(entries).toEqual([
      {
        ...logged,
        action: 'PRODUCT_CREATED',
        details: {},
        createdAt,
      },
      {
        ...logged,
        action: 'PASSPORT_PUBLISHED',
        details: { version: 1 },
        createdAt: publishedAt,
      },
    ]);
  });
});
