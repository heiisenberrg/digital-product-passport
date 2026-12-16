import { describe, expect, it } from 'vitest';
import {
  MESSAGES,
  overallState,
  type ProbeResult,
  probeHealth,
} from './health-probe';

/** A clock that advances 42 ms between the two readings. */
function clock() {
  let t = 1000;
  return () => {
    const value = t;
    t += 42;
    return value;
  };
}

function respond(status: number, body: unknown): typeof fetch {
  return async () =>
    new Response(typeof body === 'string' ? body : JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
}

describe('probeHealth', () => {
  it('reports both services up with their response times', async () => {
    const result = await probeHealth(
      'http://api/health',
      respond(200, { status: 'ok', database: 'up', databaseLatencyMs: 8 }),
      clock(),
    );

    expect(result.api).toEqual({ state: 'up', ms: 42 });
    expect(result.database).toEqual({ state: 'up', ms: 8 });
    expect(result.message).toBeNull();
  });

  it.each([
    [
      { cache: 'up', cacheLatencyMs: 2 },
      { state: 'up', ms: 2 },
    ],
    [
      { cache: 'off', cacheLatencyMs: null },
      { state: 'off', ms: null },
    ],
    [
      { cache: 'down', cacheLatencyMs: null },
      { state: 'down', ms: null },
    ],
    // An API from before the cache doesn't mention it.
    [{}, { state: 'not-checked', ms: null }],
  ] as const)('%#: reads the cache from the body', async (cache, expected) => {
    const result = await probeHealth(
      'http://api/health',
      respond(200, {
        status: 'ok',
        database: 'up',
        databaseLatencyMs: 8,
        ...cache,
      }),
      clock(),
    );

    expect(result.cache).toEqual(expected);
    // The app works without the cache: no error message for it.
    expect(result.message).toBeNull();
  });

  it('reports the database down when the API says so (503)', async () => {
    const result = await probeHealth(
      'http://api/health',
      respond(503, {
        status: 'error',
        database: 'down',
        databaseLatencyMs: null,
      }),
      clock(),
    );

    expect(result.api.state).toBe('up');
    expect(result.database).toEqual({ state: 'down', ms: null });
    expect(result.message).toBe(MESSAGES.databaseDown);
  });

  it('reports the API down, and the database not checked, on a timeout', async () => {
    const timeout: typeof fetch = async () => {
      throw new DOMException('The operation timed out.', 'TimeoutError');
    };

    const result = await probeHealth('http://api/health', timeout);

    expect(result.api).toEqual({ state: 'down', ms: null });
    expect(result.database).toEqual({ state: 'not-checked', ms: null });
    expect(result.message).toBe(MESSAGES.timeout);
  });

  it('reports the API down when the connection is refused', async () => {
    const refused: typeof fetch = async () => {
      throw new TypeError('fetch failed');
    };

    const result = await probeHealth('http://api/health', refused);

    expect(result.api.state).toBe('down');
    expect(result.message).toBe(MESSAGES.unreachable);
  });

  it('reports the API down when a proxy answers instead of the API', async () => {
    const result = await probeHealth(
      '/api/health',
      respond(500, 'Internal Server Error'),
    );

    expect(result.api.state).toBe('down');
  });
});

describe('overallState', () => {
  const up: ProbeResult = {
    api: { state: 'up', ms: 1 },
    database: { state: 'up', ms: 1 },
    cache: { state: 'up', ms: 1 },
    message: null,
    checkedAt: '',
  };
  const dbDown: ProbeResult = { ...up, database: { state: 'down', ms: null } };
  const cacheDown: ProbeResult = { ...up, cache: { state: 'down', ms: null } };
  const cacheOff: ProbeResult = { ...up, cache: { state: 'off', ms: null } };
  const apiDown: ProbeResult = {
    ...up,
    api: { state: 'down', ms: null },
    database: { state: 'not-checked', ms: null },
    cache: { state: 'not-checked', ms: null },
  };

  it.each([
    [[up, up], 'up'],
    [[up, null], 'up'],
    [[up, dbDown], 'db-down'],
    [[dbDown, apiDown], 'api-down'],
    [[up, cacheOff], 'up'],
    [[cacheDown, up], 'cache-down'],
    [[cacheDown, dbDown], 'db-down'],
  ] as const)('%#: combines both checks', (results, expected) => {
    expect(overallState([...results])).toBe(expected);
  });
});
