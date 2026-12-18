import { z } from 'zod';

/** How the example secrets in the .env.example files begin. */
export const EXAMPLE_SECRET_PREFIX = 'local-only';

/** Hostnames that lead back to the machine they are opened on (URL keeps IPv6 in brackets). */
const LOCAL_HOSTNAMES = ['localhost', '127.0.0.1', '[::1]'];

/**
 * Every environment variable the API reads, checked once at startup.
 * If a value is missing or malformed, the app refuses to boot and says exactly what is wrong,
 * instead of failing later at the first database query.
 */
export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    /**
     * The web app's origin as the browser sees it, e.g. "http://localhost:3000".
     * Requests that change data are accepted from this origin (CSRF check).
     */
    APP_ORIGIN: z
      .url({ protocol: /^https?$/ })
      .default('http://localhost:3000'),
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
     * (X-Forwarded-For), in Express "trust proxy" syntax: addresses or a hop
     * count. The web app is one: it adds the address that reached it to the
     * header (apps/web/src/instrumentation.ts). "loopback" by default, which
     * fails safe when the API can be reached directly; 1 where only the web
     * app reaches it (Docker, CI), 2 with a reverse proxy in front of that.
     */
    TRUST_PROXY: z.string().min(1).default('loopback'),
    /**
     * Where uploaded files are kept: a folder, relative to apps/api or absolute.
     * Created at startup. In production it is a mounted volume.
     */
    UPLOADS_DIR: z.string().min(1).default('uploads'),
    /**
     * Redis, for the cache and the rate limits, e.g. "redis://localhost:6379".
     * Optional: without it nothing is cached and limits are counted in memory.
     * An empty value counts as unset.
     */
    REDIS_URL: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.url({ protocol: /^rediss?$/ }).optional(),
    ),
    /** How much the API logs. "silent" turns logging off (the tests use it). */
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
  })
  /**
   * The .env.example files ship a JWT_SECRET that starts with "local-only", so the app
   * runs out of the box on a laptop. Anyone who reads the repository knows it, so it
   * must never sign tokens for a site served over https.
   */
  .refine(
    (env) =>
      !(
        env.JWT_SECRET.startsWith(EXAMPLE_SECRET_PREFIX) &&
        env.APP_ORIGIN.startsWith('https:')
      ),
    {
      path: ['JWT_SECRET'],
      message:
        'is the published example value; set your own (openssl rand -base64 32) before serving over https',
    },
  )
  /**
   * PUBLIC_BASE_URL falls back to localhost, which suits a laptop. A site served over
   * https is a real deployment, and QR codes printed with localhost in them lead nowhere.
   * This runs even when PUBLIC_BASE_URL itself failed; a value that isn't a URL is left
   * to that field's own message.
   */
  .refine(
    (env) =>
      !(
        env.APP_ORIGIN.startsWith('https:') &&
        URL.canParse(env.PUBLIC_BASE_URL) &&
        LOCAL_HOSTNAMES.includes(new URL(env.PUBLIC_BASE_URL).hostname)
      ),
    {
      path: ['PUBLIC_BASE_URL'],
      message:
        'is unset or points at localhost; set it to the address of the public passport pages before serving over https (QR codes start with it)',
    },
  );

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
