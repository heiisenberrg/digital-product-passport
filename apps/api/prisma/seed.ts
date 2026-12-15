import 'dotenv/config';
import { resolve } from 'node:path';
import { PasswordHasher } from '@nestjs/authentication';
import { PrismaPg } from '@prisma/adapter-pg';
import { z } from 'zod';
import {
  EXAMPLE_SECRET_PREFIX,
  validateEnv,
} from '../src/config/env.schema.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { COUNTRIES } from './data/countries.js';
import { DEFAULT_CATEGORIES, ORGANIZATION } from './data/organization.js';
import { SEED_COMPOSITIONS, SEED_PRODUCTS } from './data/products.js';
import { SEED_USERS } from './data/users.js';
import { seedDemo } from './demo/seed-demo.js';

/** The seed's own settings: the first passwords of the seeded people. */
const seedEnvSchema = z.object({
  SEED_ADMIN_PASSWORD: z.string().min(12, 'must be at least 12 characters'),
  SEED_EDITOR_PASSWORD: z.string().min(12, 'must be at least 12 characters'),
});

/**
 * Fills the database with the data the app needs to run: `pnpm db:seed`.
 *
 * Safe to run any number of times (Docker will run it on every start):
 * - countries are inserted, or renamed to match data/countries.ts;
 * - the organization is created once, then found by its slug and left as its admins edited it;
 * - default categories go only to an organization that has never had any, so a category
 *   an admin archived is not brought back;
 * - each seeded person is created once, with the password from SEED_*_PASSWORD. After
 *   that their account is left alone, so a password changed in the app is kept;
 * - sample products (drafts, created by the seeded admin) go only to an organization
 *   that hasn't published yet, each one unless a product with its SKU and serial number
 *   was ever there, so a product someone deleted is not brought back;
 * - sample materials and sustainability figures go to a sample product that has none;
 * - the demo (demo/seed-demo.ts) goes to an organization that hasn't published yet:
 *   pictures, certificates and documents, eight published passports and their scans.
 */
async function main(): Promise<void> {
  const env = validateEnv(process.env);
  const seedEnv = seedEnvSchema.safeParse(process.env);
  if (!seedEnv.success) {
    const errors = seedEnv.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid seed configuration:\n${errors}`);
  }
  // The .env.example passwords are published: fine on a laptop, never on a real site.
  const examplePasswords = Object.entries(seedEnv.data)
    .filter(([, password]) => password.startsWith(EXAMPLE_SECRET_PREFIX))
    .map(([key]) => key);
  if (env.APP_ORIGIN.startsWith('https:') && examplePasswords.length > 0) {
    throw new Error(
      `Invalid seed configuration:\n  - ${examplePasswords.join(', ')}: the published example value; set your own before serving over https`,
    );
  }
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
  });

  try {
    await prisma.$transaction(
      COUNTRIES.map((country) =>
        prisma.country.upsert({
          where: { code: country.code },
          create: country,
          update: { name: country.name },
        }),
      ),
    );
    console.log(`countries: ${COUNTRIES.length} in place`);

    const organization = await prisma.organization.upsert({
      where: { slug: ORGANIZATION.slug },
      create: ORGANIZATION,
      update: {},
    });
    console.log(`organization: ${organization.name}`);

    // Counts archived categories too: an organization that has any has been set up already.
    const existing = await prisma.category.count({
      where: { organizationId: organization.id },
    });
    if (existing === 0) {
      const { count } = await prisma.category.createMany({
        data: DEFAULT_CATEGORIES.map((name) => ({
          organizationId: organization.id,
          name,
        })),
      });
      console.log(`categories: created ${count}`);
    } else {
      console.log(`categories: kept the existing ${existing}`);
    }

    const hasher = new PasswordHasher();
    for (const person of SEED_USERS) {
      const found = await prisma.user.findUnique({
        where: { email: person.email },
        select: { id: true },
      });
      if (found) {
        console.log(`user: kept ${person.email}`);
        continue;
      }
      await prisma.user.create({
        data: {
          organizationId: organization.id,
          name: person.name,
          email: person.email,
          role: person.role,
          passwordHash: await hasher.hash(seedEnv.data[person.passwordEnv]),
        },
      });
      console.log(`user: created ${person.email} (${person.role})`);
    }

    const adminEmail = SEED_USERS.find(
      (person) => person.role === 'ADMIN',
    )?.email;
    if (!adminEmail) throw new Error('data/users.ts has no admin.');
    const admin = await prisma.user.findUniqueOrThrow({
      where: { email: adminEmail },
      select: { id: true },
    });
    const published = await prisma.passport.count({
      where: { organizationId: organization.id },
    });
    if (published === 0) {
      // Deleted products count too: one someone deleted stays deleted.
      const existing = await prisma.product.findMany({
        where: { organizationId: organization.id },
        select: { sku: true, serialNumber: true },
      });
      const taken = new Set(
        existing.map((product) => `${product.sku}/${product.serialNumber}`),
      );
      const categories = await prisma.category.findMany({
        where: { organizationId: organization.id, deletedAt: null },
        select: { id: true, name: true },
      });
      const categoryId = new Map(categories.map((c) => [c.name, c.id]));
      const { count } = await prisma.product.createMany({
        data: SEED_PRODUCTS.flatMap(
          ({ category, productionDate, ...product }) => {
            const inCategory = categoryId.get(category);
            if (
              !inCategory ||
              taken.has(`${product.sku}/${product.serialNumber}`)
            ) {
              return [];
            }
            return [
              {
                ...product,
                organizationId: organization.id,
                categoryId: inCategory,
                productionDate: productionDate
                  ? new Date(`${productionDate}T00:00:00.000Z`)
                  : null,
                createdById: admin.id,
                updatedById: admin.id,
              },
            ];
          },
        ),
      });
      console.log(
        `products: created ${count}, kept the existing ${existing.length}`,
      );
    } else {
      console.log('products: kept, the organization has published already');
    }

    // Per sample product, and only where nothing has been entered yet: an
    // older database gets the figures, and someone's edits are never overwritten.
    for (const composition of SEED_COMPOSITIONS) {
      const product = await prisma.product.findFirst({
        where: {
          organizationId: organization.id,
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

    await seedDemo(prisma, {
      organizationId: organization.id,
      adminId: admin.id,
      uploadsDir: resolve(env.UPLOADS_DIR),
    });
  } finally {
    await prisma.$disconnect();
  }
}

await main();
