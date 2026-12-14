import createClient from 'openapi-fetch';
import type { paths } from './schema';

/**
 * The typed API client for code running in the browser.
 *
 * Paths and bodies are checked against the API's OpenAPI document
 * (`pnpm --filter web api:types` regenerates schema.d.ts from docs/openapi.json),
 * so calling an endpoint that doesn't exist, or with the wrong body, fails to compile.
 * Requests go to this app's own `/api`, which Next forwards to the API.
 */
export const api = createClient<paths>({ baseUrl: '/api' });

export { ApiError, unwrap } from './error';
