import createClient from 'openapi-fetch';
import { createRefreshingFetch } from './refreshing-fetch';
import type { paths } from './schema';

/**
 * The typed API client for code running in the browser.
 *
 * Paths and bodies are checked against the API's OpenAPI document
 * (`pnpm --filter web api:types` regenerates schema.d.ts from docs/openapi.json),
 * so calling an endpoint that doesn't exist, or with the wrong body, fails to compile.
 * Requests go to this app's own `/api`, which Next forwards to the API.
 *
 * Signed-in calls carry the httpOnly session cookies automatically (same origin).
 * When the 15-minute access token has expired, the client refreshes it once and
 * repeats the call; when the session itself is over, it opens the sign-in page.
 */
export const api = createClient<paths>({
  baseUrl: '/api',
  fetch: createRefreshingFetch({
    refresh: async () =>
      (await fetch('/api/auth/refresh', { method: 'POST' })).ok,
    onSessionEnded: () => {
      if (window.location.pathname !== '/login') {
        // A full page load on purpose: it drops everything cached for the old
        // session. (This module has no router; the rule assumes a component.)
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign('/login?reason=session-ended');
      }
    },
  }),
});

export { ApiError, unwrap } from './error';
