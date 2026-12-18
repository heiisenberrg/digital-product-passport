import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PASSPORT } from '@/test/fixtures';
import { lookUpPassport } from './server';

// A guard for the build (a Client Component may not import it); a test may.
vi.mock('server-only', () => ({}));
// The page's request, as instrumentation.ts leaves it: the visitor's address
// added at the end.
vi.mock('next/headers', () => ({
  headers: () =>
    Promise.resolve(
      new Headers({ 'X-Forwarded-For': '198.51.100.7, 203.0.113.9' }),
    ),
}));

beforeAll(() => {
  vi.stubEnv('API_INTERNAL_URL', 'http://api.internal');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('lookUpPassport', () => {
  it('asks the API for the passport as the visitor, so it counts against them', async () => {
    const fetched = vi.fn<(request: Request) => Promise<Response>>(() =>
      Promise.resolve(Response.json(PASSPORT)),
    );
    vi.stubGlobal('fetch', fetched);

    const lookup = await lookUpPassport('0f9b2c1e-1d2a-4c3b-8e4f-5a6b7c8d9e0f');

    expect(lookup).toEqual({ kind: 'found', passport: PASSPORT });
    const [request] = fetched.mock.calls[0] ?? [];
    expect(request?.url).toBe(
      'http://api.internal/passport/0f9b2c1e-1d2a-4c3b-8e4f-5a6b7c8d9e0f',
    );
    expect(request?.headers.get('X-Forwarded-For')).toBe(
      '198.51.100.7, 203.0.113.9',
    );
  });
});
