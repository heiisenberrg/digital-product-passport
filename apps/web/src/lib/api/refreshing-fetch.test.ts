import { describe, expect, it, vi } from 'vitest';
import { createRefreshingFetch } from './refreshing-fetch';

const url = (path: string) => `http://localhost${path}`;
const status = (code: number) => new Response(null, { status: code });

describe('createRefreshingFetch', () => {
  it('passes other answers through without refreshing', async () => {
    const refresh = vi.fn();
    const fetch = createRefreshingFetch({
      send: async () => status(200),
      refresh,
      onSessionEnded: vi.fn(),
    });

    expect((await fetch(new Request(url('/api/products')))).status).toBe(200);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('on a 401, refreshes once and repeats the request with its body', async () => {
    const bodies: string[] = [];
    let calls = 0;
    const fetch = createRefreshingFetch({
      send: async (request) => {
        bodies.push(await request.text());
        return status(++calls === 1 ? 401 : 201);
      },
      refresh: async () => true,
      onSessionEnded: vi.fn(),
    });

    const response = await fetch(
      new Request(url('/api/categories'), {
        method: 'POST',
        body: '{"name":"Tents"}',
      }),
    );

    expect(response.status).toBe(201);
    expect(bodies).toEqual(['{"name":"Tents"}', '{"name":"Tents"}']);
  });

  it('shares one refresh between requests that fail together', async () => {
    const refresh = vi.fn(async () => true);
    const seen = new Set<string>();
    const fetch = createRefreshingFetch({
      // Each path fails the first time, then succeeds.
      send: async (request) => {
        const first = !seen.has(request.url);
        seen.add(request.url);
        return status(first ? 401 : 200);
      },
      refresh,
      onSessionEnded: vi.fn(),
    });

    const answers = await Promise.all(
      ['/api/a', '/api/b', '/api/c'].map((path) =>
        fetch(new Request(url(path))),
      ),
    );

    expect(answers.map((answer) => answer.status)).toEqual([200, 200, 200]);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('ends the session when the refresh fails too', async () => {
    const onSessionEnded = vi.fn();
    const fetch = createRefreshingFetch({
      send: async () => status(401),
      refresh: async () => false,
      onSessionEnded,
    });

    expect((await fetch(new Request(url('/api/auth/me')))).status).toBe(401);
    expect(onSessionEnded).toHaveBeenCalledTimes(1);
  });

  it('counts a refresh that throws (network down) as failed', async () => {
    const onSessionEnded = vi.fn();
    const fetch = createRefreshingFetch({
      send: async () => status(401),
      refresh: () => Promise.reject(new TypeError('Failed to fetch')),
      onSessionEnded,
    });

    await fetch(new Request(url('/api/auth/me')));
    expect(onSessionEnded).toHaveBeenCalled();
  });

  it('leaves the sign-in endpoints alone: a wrong password is not an expired session', async () => {
    const refresh = vi.fn();
    const fetch = createRefreshingFetch({
      send: async () => status(401),
      refresh,
      onSessionEnded: vi.fn(),
    });

    await fetch(new Request(url('/api/auth/login'), { method: 'POST' }));
    await fetch(new Request(url('/api/auth/refresh'), { method: 'POST' }));
    expect(refresh).not.toHaveBeenCalled();
  });
});
