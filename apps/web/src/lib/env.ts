import 'server-only';
import { z } from 'zod';

/**
 * Server-side settings of the web app, checked once when first read.
 * `server-only` makes the build fail if a Client Component imports this file,
 * so these values can never be shipped to the browser.
 */
const serverEnvSchema = z.object({
  /**
   * Where the Next.js server reaches the API directly (Server Components, the
   * /api rewrite). On your machine http://localhost:4000; in Docker http://api:4000.
   */
  API_INTERNAL_URL: z.url().default('http://localhost:4000'),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  if (!cached) {
    const result = serverEnvSchema.safeParse(process.env);
    if (!result.success) {
      const errors = result.error.issues
        .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
        .join('\n');
      throw new Error(`Invalid web environment configuration:\n${errors}`);
    }
    cached = result.data;
  }
  return cached;
}
