import 'dotenv/config';
import { PasswordHasher } from '@nestjs/authentication';
import { PrismaPg } from '@prisma/adapter-pg';
import { z } from 'zod';
import { validateEnv } from '../src/config/env.schema.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { COUNTRIES } from './data/countries.js';
import { DEFAULT_CATEGORIES, ORGANIZATION } from './data/organization.js';
import { SEED_USERS } from './data/users.js';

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
 *   that their account is left alone, so a password changed in the app is kept.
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
  } finally {
    await prisma.$disconnect();
  }
}

await main();
