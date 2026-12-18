import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { SEED_COMPOSITIONS, SEED_PRODUCTS } from '../data/products.js';
import { seedDemo } from './seed-demo.js';

/** A product's SKU and serial number, which together say which sample it is. */
const keyOf = (product: { sku: string; serialNumber: string }) =>
  `${product.sku}/${product.serialNumber}`;

/**
 * The sample products (drafts, created by the seeded admin), their materials
 * and sustainability figures, and the demo (seed-demo.ts), for an organization
 * that has published nothing and whose products, deleted ones included, are
 * all samples. One with a product of its own, or that has published, is left
 * alone. Decided before anything goes in. A first run cut off after the samples
 * is finished by the next: each step adds only what isn't there yet, and a
 * sample someone deleted stays deleted.
 */
export async function seedSamples(
  prisma: PrismaClient,
  options: {
    organizationId: string;
    adminId: string;
    /** Where uploads are stored: the app's UPLOADS_DIR, resolved. */
    uploadsDir: string;
  },
): Promise<void> {
  const { organizationId, adminId } = options;
  const [published, existing] = await Promise.all([
    prisma.passport.count({ where: { organizationId } }),
    prisma.product.findMany({
      where: { organizationId },
      select: { sku: true, serialNumber: true },
    }),
  ]);
  const samples = new Set(SEED_PRODUCTS.map(keyOf));
  if (
    published > 0 ||
    existing.some((product) => !samples.has(keyOf(product)))
  ) {
    console.log(
      'samples and demo: kept, the organization has published or has products of its own',
    );
    return;
  }

  const taken = new Set(existing.map(keyOf));
  const categories = await prisma.category.findMany({
    where: { organizationId, deletedAt: null },
    select: { id: true, name: true },
  });
  const categoryId = new Map(categories.map((c) => [c.name, c.id]));
  const { count } = await prisma.product.createMany({
    data: SEED_PRODUCTS.flatMap(({ category, productionDate, ...product }) => {
      const inCategory = categoryId.get(category);
      if (!inCategory || taken.has(keyOf(product))) return [];
      return [
        {
          ...product,
          organizationId,
          categoryId: inCategory,
          productionDate: productionDate
            ? new Date(`${productionDate}T00:00:00.000Z`)
            : null,
          createdById: adminId,
          updatedById: adminId,
        },
      ];
    }),
  });
  console.log(
    `products: created ${count}, kept the existing ${existing.length}`,
  );

  // Per sample product, and only where nothing has been entered yet.
  for (const composition of SEED_COMPOSITIONS) {
    const product = await prisma.product.findFirst({
      where: {
        organizationId,
        sku: composition.sku,
        serialNumber: composition.serialNumber,
        deletedAt: null,
      },
      select: {
        id: true,
        name: true,
        sustainability: { select: { productId: true } },
        _count: { select: { materials: true } },
      },
    });
    if (!product) continue;
    if (product._count.materials === 0) {
      await prisma.material.createMany({
        data: composition.materials.map((material, sortOrder) => ({
          ...material,
          productId: product.id,
          sortOrder,
        })),
      });
      console.log(
        `materials: created ${composition.materials.length} for ${product.name}`,
      );
    }
    if (!product.sustainability) {
      await prisma.productSustainability.create({
        data: { productId: product.id, ...composition.sustainability },
      });
      console.log(`sustainability: created for ${product.name}`);
    }
  }

  await seedDemo(prisma, options);
}
