import 'server-only';
import createClient from 'openapi-fetch';
import { serverEnv } from '../env';
import type { paths } from './schema';

/**
 * The typed API client for Server Components and Server Actions: it calls the API
 * directly (API_INTERNAL_URL), without going through the browser-facing /api path.
 */
export function serverApi() {
  return createClient<paths>({ baseUrl: serverEnv().API_INTERNAL_URL });
}

export { ApiError, unwrap } from './error';
