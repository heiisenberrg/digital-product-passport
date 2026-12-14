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
  /**
   * The web app's origin as the browser sees it, e.g. "http://localhost:3000".
   * Requests that change data are accepted from this origin (CSRF check).
   */
  APP_ORIGIN: z.url({ protocol: /^https?$/ }).default('http://localhost:3000'),
  /**
   * Where the public passport pages live, e.g. "https://dpp.example.com".
   * Passport links and QR codes start with it, never with the organization's
   * own website. The Organization page shows it read-only.
   */
  PUBLIC_BASE_URL: z
    .url({ protocol: /^https?$/ })
    .transform((url) => url.replace(/\/+$/, ''))
    .default('http://localhost:3000'),
  /**
   * Signs the access tokens (HS256). At least 32 characters: generate one with
   * `openssl rand -base64 32`. Changing it signs everyone out.
   */
  JWT_SECRET: z
    .string()
    .min(32, 'must be at least 32 characters (openssl rand -base64 32)'),
  /**
   * Which proxies in front of the API to believe about the client's IP
   * (X-Forwarded-For), in Express "trust proxy" syntax. The web app's /api
   * rewrite is one: on one machine it is "loopback".
   */
  TRUST_PROXY: z.string().min(1).default('loopback'),
  /**
   * Where uploaded files are kept: a folder, relative to apps/api or absolute.
   * Created at startup. In production it is a mounted volume.
   */
  UPLOADS_DIR: z.string().min(1).default('uploads'),
  /** How much the API logs. "silent" turns logging off (the tests use it). */
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
});

/** The validated config's type, inferred from the schema so the two can never drift apart. */
export type Env = z.infer<typeof envSchema>;

/** Passed to ConfigModule.forRoot({ validate }). Receives process.env merged with the .env file. */
export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const errors = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${errors}`);
  }
  return result.data;
}
