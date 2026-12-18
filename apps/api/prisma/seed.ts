import 'dotenv/config';
import { resolve } from 'node:path';
import { PasswordHasher } from '@nestjs/authentication';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { COUNTRIES } from './data/countries.js';
import { DEFAULT_CATEGORIES, ORGANIZATION } from './data/organization.js';
import { SEED_USERS } from './data/users.js';
import { recordSeededHistory } from './demo/history.js';
import { seedSamples } from './demo/seed-samples.js';
import { validateSeedEnv } from './seed-env.js';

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
 * - sample products (drafts, created by the seeded admin) with their materials and
 *   sustainability figures, then the demo (demo/seed-demo.ts: pictures, certificates and
 *   documents, eight published passports and their scans), go only to an organization
 *   that has published nothing and whose products, deleted ones included, are all
 *   samples (demo/seed-samples.ts). One with a product of its own is left alone. Each
 *   step adds only what isn't there, so a first run cut off after the samples is
 *   finished by the next, and a sample someone deleted is not brought back.
 */
async function main(): Promise<void> {
  const env = validateSeedEnv(process.env);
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
          passwordHash: await hasher.hash(env[person.passwordEnv]),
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
    await seedSamples(prisma, {
      organizationId: organization.id,
      adminId: admin.id,
      uploadsDir: resolve(env.UPLOADS_DIR),
    });
    await recordSeededHistory(prisma, organization.id);
  } finally {
    await prisma.$disconnect();
  }
}

await main();
