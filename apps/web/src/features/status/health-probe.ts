import type { components } from '@/lib/api/schema';

type HealthStatus = components['schemas']['HealthStatus'];

export type ServiceState = 'up' | 'down' | 'not-checked';

export interface ServiceCheck {
  state: ServiceState;
  /** Response time in whole milliseconds; null when there is no measurement. */
  ms: number | null;
}

export interface ProbeResult {
  api: ServiceCheck;
  database: ServiceCheck;
  /** What went wrong, in words for the page; null when everything is up. */
  message: string | null;
  /** ISO timestamp of when the check finished. */
  checkedAt: string;
}

export type OverallState = 'up' | 'db-down' | 'api-down';

export const PROBE_TIMEOUT_MS = 3_000;

/** Tab title per overall state; the layout's template adds " · DPP Studio". */
export const STATUS_TITLE: Record<OverallState, string> = {
  up: 'System status',
  'db-down': 'System status · database down',
  'api-down': 'System status · API unreachable',
};

export const MESSAGES = {
  timeout: 'Can’t reach the API (no answer after 3 seconds).',
  unreachable: 'Can’t reach the API.',
  databaseDown: 'The API can’t reach the database.',
} as const;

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
    message: databaseUp ? null : MESSAGES.databaseDown,
    checkedAt: new Date().toISOString(),
  };
}

/** One state for the banner: an API failure anywhere wins, then a database failure. */
export function overallState(results: (ProbeResult | null)[]): OverallState {
  const known = results.filter(
    (result): result is ProbeResult => result !== null,
  );
  if (known.some((result) => result.api.state === 'down')) return 'api-down';
  if (known.some((result) => result.database.state === 'down'))
    return 'db-down';
  return 'up';
}

function apiDown(message: string): ProbeResult {
  return {
    api: { state: 'down', ms: null },
    database: { state: 'not-checked', ms: null },
    message,
    checkedAt: new Date().toISOString(),
  };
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
