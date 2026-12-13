import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { validateEnv } from '../src/config/env.schema.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { COUNTRIES } from './data/countries.js';
import { DEFAULT_CATEGORIES, ORGANIZATION } from './data/organization.js';

/**
 * Fills the database with the data the app needs to run: `pnpm db:seed`.
 *
 * Safe to run any number of times (Docker will run it on every start):
 * - countries are inserted, or renamed to match data/countries.ts;
 * - the organization is created once, then found by its slug and left as its admins edited it;
 * - default categories go only to an organization that has never had any, so a category
 *   an admin archived is not brought back.
 */
async function main(): Promise<void> {
  const env = validateEnv(process.env);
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
  } finally {
    await prisma.$disconnect();
  }
}

await main();
