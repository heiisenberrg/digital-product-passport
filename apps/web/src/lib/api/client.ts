import createClient from 'openapi-fetch';
import { createRefreshingFetch } from './refreshing-fetch';
import type { paths } from './schema';
import { sendWithProgress, type UploadProgress } from './upload';

let refreshing: Promise<boolean> | null = null;

/**
 * Trades the refresh cookie for a new token pair, once at a time for the whole
 * page: the refresh token is single use, so the API client and an upload
 * refreshing together would look like a stolen token.
 */
function refreshSession(): Promise<boolean> {
  refreshing ??= fetch('/api/auth/refresh', { method: 'POST' })
    .then(
      (response) => response.ok,
      () => false,
    )
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

function endSession(): void {
  if (window.location.pathname !== '/login') {
    // A full page load on purpose: it drops everything cached for the old
    // session. (This module has no router; the rule assumes a component.)
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/login?reason=session-ended');
  }
}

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
    refresh: refreshSession,
    onSessionEnded: endSession,
  }),
});

/**
 * Options for one upload through `api`, so it reports its progress and can be
 * cancelled: `api.POST(path, { body, ...uploadOptions(progress) })`. It is
 * sent with XMLHttpRequest (fetch has no upload progress) and still refreshes
 * an expired session like any other call.
 */
export function uploadOptions(progress: UploadProgress = {}) {
  return {
    fetch: createRefreshingFetch({
      send: sendWithProgress(progress.onProgress),
      refresh: refreshSession,
      onSessionEnded: endSession,
    }),
    signal: progress.signal,
  };
}

export type { UploadProgress } from './upload';

export { ApiError, unwrap } from './error';
