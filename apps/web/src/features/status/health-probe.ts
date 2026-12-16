import { messagesFor } from '@/i18n/messages';
import type { components } from '@/lib/api/schema';

type HealthStatus = components['schemas']['HealthStatus'];

/** off: the API runs without it (the cache, without REDIS_URL). */
export type ServiceState = 'up' | 'down' | 'off' | 'not-checked';

export interface ServiceCheck {
  state: ServiceState;
  /** Response time in whole milliseconds; null when there is no measurement. */
  ms: number | null;
}

export interface ProbeResult {
  api: ServiceCheck;
  database: ServiceCheck;
  /** Redis: optional, so its being down is a warning, not an outage. */
  cache: ServiceCheck;
  /** What went wrong, in words for the page; null when everything is up. */
  message: string | null;
  /** ISO timestamp of when the check finished. */
  checkedAt: string;
}

export type OverallState = 'up' | 'cache-down' | 'db-down' | 'api-down';

export const PROBE_TIMEOUT_MS = 3_000;

/**
 * Tab title per overall state, in English for the page's metadata; the
 * layout's template adds " · DPP Studio". The words live in the word file.
 */
export const STATUS_TITLE: Record<OverallState, string> =
  messagesFor('en').shell.status.tabTitle;

/**
 * What went wrong, in English: the server's check reaches the browser as data,
 * and CheckCard says it in the page's language by its key.
 */
export const MESSAGES = messagesFor('en').shell.status.reasons;

/**
 * Calls the API's GET /health and turns the outcome into one row per service.
 *
 * Used twice by the System status page: by the web server against the API directly,
 * and by the browser through the web app's /api rewrite. Comparing the two tells
 * apart "the API is down" from "the proxy in between is broken".
 */
export async function probeHealth(
  url: string,
  fetchImpl: typeof fetch = fetch,
  now: () => number = () => performance.now(),
): Promise<ProbeResult> {
  const started = now();
  let response: Response;
  try {
    response = await fetchImpl(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
  } catch (error) {
    const timedOut =
      error instanceof DOMException &&
      (error.name === 'TimeoutError' || error.name === 'AbortError');
    return apiDown(timedOut ? MESSAGES.timeout : MESSAGES.unreachable);
  }
  const apiMs = Math.round(now() - started);

  const body = await readHealth(response);
  // A 502/500 from a proxy, or anything that isn't our health body, means the
  // API itself didn't answer.
  if (!body) return apiDown(MESSAGES.unreachable);

  const databaseUp = body.database === 'up';
  return {
    api: { state: 'up', ms: apiMs },
    database: databaseUp
      ? { state: 'up', ms: body.databaseLatencyMs }
      : { state: 'down', ms: null },
    cache: cacheCheck(body),
    message: databaseUp ? null : MESSAGES.databaseDown,
    checkedAt: new Date().toISOString(),
  };
}

/**
 * One state for the banner: an API failure anywhere wins, then a database
 * failure, then the cache (the app works without it, a little slower).
 */
export function overallState(results: (ProbeResult | null)[]): OverallState {
  const known = results.filter(
    (result): result is ProbeResult => result !== null,
  );
  if (known.some((result) => result.api.state === 'down')) return 'api-down';
  if (known.some((result) => result.database.state === 'down'))
    return 'db-down';
  if (known.some((result) => result.cache.state === 'down'))
    return 'cache-down';
  return 'up';
}

function apiDown(message: string): ProbeResult {
  return {
    api: { state: 'down', ms: null },
    database: { state: 'not-checked', ms: null },
    cache: { state: 'not-checked', ms: null },
    message,
    checkedAt: new Date().toISOString(),
  };
}

function cacheCheck(body: HealthStatus): ServiceCheck {
  // An API from before the cache says nothing about it.
  switch (body.cache as HealthStatus['cache'] | undefined) {
    case 'up':
      return { state: 'up', ms: body.cacheLatencyMs };
    case 'down':
      return { state: 'down', ms: null };
    case 'off':
      return { state: 'off', ms: null };
    default:
      return { state: 'not-checked', ms: null };
  }
}

async function readHealth(response: Response): Promise<HealthStatus | null> {
  try {
    const body: unknown = await response.json();
    if (
      typeof body === 'object' &&
      body !== null &&
      'database' in body &&
      (body.database === 'up' || body.database === 'down')
    ) {
      return body as HealthStatus;
    }
    return null;
  } catch {
    return null;
  }
}
