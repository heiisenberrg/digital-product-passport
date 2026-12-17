import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRefreshingFetch } from './refreshing-fetch';

const url = (path: string) => `http://localhost${path}`;
const status = (code: number) => new Response(null, { status: code });
const roundTrip = () => new Promise((resolve) => setTimeout(resolve, 1));

/**
 * Web Locks for the tests, as a browser gives them to every tab: callbacks
 * run one at a time, in the order asked for, and `ifAvailable` gets `null`
 * while the lock is held or asked for.
 */
function fakeLocks() {
  let queued = 0;
  let tail: Promise<unknown> = Promise.resolve();
  return {
    request(
      _name: string,
      ...rest:
        | [LockGrantedCallback<unknown>]
        | [LockOptions, LockGrantedCallback<unknown>]
    ): Promise<unknown> {
      const callback = rest.length === 1 ? rest[0] : rest[1];
      const options = rest.length === 1 ? {} : rest[0];
      if (options.ifAvailable && queued > 0) {
        return Promise.resolve(callback(null));
      }
      queued += 1;
      const run = tail
        .then(() => callback({} as Lock))
        .finally(() => {
          queued -= 1;
        });
      tail = run.catch(() => undefined);
      return run;
    },
  };
}

/**
 * The API, and the cookies every tab of the browser shares. The access cookie
 * has lapsed; the refresh token is single use, as in the API's token store: a
 * token sent a second time is taken for a stolen one, and the session ends.
 * (The API forgives a second use within 30 seconds for a lost answer; this
 * fake doesn't, so a client that sends a token twice fails here.)
 */
function fakeServer() {
  const cookies = { access: 'lapsed', refresh: 'r1' };
  const spent = new Set<string>();
  let revoked = false;
  return {
    refreshes: 0,
    send: async () => {
      const access = cookies.access;
      await roundTrip();
      return status(access === 'fresh' ? 200 : 401);
    },
    async refresh() {
      // The browser sends the cookie it holds when the request leaves.
      const token = cookies.refresh;
      this.refreshes += 1;
      await roundTrip();
      if (revoked || spent.has(token)) {
        revoked = true;
        return false;
      }
      spent.add(token);
      cookies.refresh = `${token}+`;
      cookies.access = 'fresh';
      return true;
    },
  };
}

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

describe('createRefreshingFetch in two tabs', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** A tab: its own fetch wrapper, sending through the shared server. */
  const tab = (
    server: ReturnType<typeof fakeServer>,
    refresh = () => server.refresh(),
  ) => {
    const onSessionEnded = vi.fn();
    const fetch = createRefreshingFetch({
      send: server.send,
      refresh,
      onSessionEnded,
    });
    return { fetch, onSessionEnded };
  };

  it('refreshes in one tab at a time: the tab that waited tries its request again with the new cookies', async () => {
    vi.stubGlobal('navigator', { locks: fakeLocks() });
    const server = fakeServer();
    const tabs = [tab(server), tab(server)];

    const answers = await Promise.all(
      tabs.map((each) => each.fetch(new Request(url('/api/products')))),
    );

    expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
    expect(server.refreshes).toBe(1);
    for (const each of tabs) expect(each.onSessionEnded).not.toHaveBeenCalled();
  });

  it('refreshes after waiting when the other tab’s refresh changed nothing', async () => {
    vi.stubGlobal('navigator', { locks: fakeLocks() });
    const server = fakeServer();
    const offline = tab(server, async () => {
      await roundTrip();
      throw new TypeError('Failed to fetch');
    });
    const online = tab(server);

    const [, answer] = await Promise.all([
      offline.fetch(new Request(url('/api/products'))),
      online.fetch(new Request(url('/api/products'))),
    ]);

    expect(answer?.status).toBe(200);
    expect(server.refreshes).toBe(1);
    expect(online.onSessionEnded).not.toHaveBeenCalled();
  });
});
