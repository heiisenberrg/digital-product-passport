import { z } from 'zod';

/**
 * Every environment variable the API reads, checked once at startup.
 * If a value is missing or malformed, the app refuses to boot and says exactly what is wrong,
 * instead of failing later at the first database query.
 */
export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

/** The validated config's type, inferred from the schema so the two can never drift apart. */
export type Env = z.infer<typeof envSchema>;

/** Passed to ConfigModule.forRoot({ validate }). Receives process.env merged with the .env file. */
export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return result.data;
}
