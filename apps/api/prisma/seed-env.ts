import { z } from 'zod';
import { EXAMPLE_SECRET_PREFIX, envSchema } from '../src/config/env.schema.js';

const password = z.string().min(12, 'must be at least 12 characters');

/**
 * What the seed reads, and only that: the API settings it uses, checked by the
 * API's own rules, and the first passwords of the seeded people. The API's
 * other settings, JWT_SECRET among them, aren't the seed's to demand.
 */
const seedEnvSchema = z.object({
  DATABASE_URL: envSchema.shape.DATABASE_URL,
  APP_ORIGIN: envSchema.shape.APP_ORIGIN,
  UPLOADS_DIR: envSchema.shape.UPLOADS_DIR,
  SEED_ADMIN_PASSWORD: password,
  SEED_EDITOR_PASSWORD: password,
});

export type SeedEnv = z.infer<typeof seedEnvSchema>;

/** The seed's settings from process.env; says what is missing or wrong, as the API does. */
export function validateSeedEnv(config: Record<string, unknown>): SeedEnv {
  const result = seedEnvSchema.safeParse(config);
  if (!result.success) {
    const errors = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid seed configuration:\n${errors}`);
  }
  const env = result.data;
  // The .env.example passwords are published: fine on a laptop, never on a real site.
  const examplePasswords = (
    ['SEED_ADMIN_PASSWORD', 'SEED_EDITOR_PASSWORD'] as const
  ).filter((key) => env[key].startsWith(EXAMPLE_SECRET_PREFIX));
  if (env.APP_ORIGIN.startsWith('https:') && examplePasswords.length > 0) {
    throw new Error(
      `Invalid seed configuration:\n  - ${examplePasswords.join(', ')}: the published example value; set your own before serving over https`,
    );
  }
  return env;
}
