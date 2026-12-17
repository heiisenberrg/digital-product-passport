import { EventEmitter } from 'node:events';
import type { Cache } from 'cache-manager';
import { CacheService } from './cache.service.js';
import type { RedisConnection } from './redis.connection.js';

/**
 * A store that keeps values in a Map, or fails every call (`failing`, which a
 * test can narrow to some keys). Writes go to the Keyv store underneath
 * (`stores`), which says whether it kept them, as the real one does.
 */
function fakeStore(failing = false) {
  const values = new Map<string, unknown>();
  const fake = {
    values,
    failing: (_key: string) => failing,
    store: {} as Cache,
  };
  const keep = (key: string, value: unknown) => {
    if (fake.failing(key)) return false;
    values.set(key, value);
    return true;
  };
  fake.store = {
    get: (key: string) =>
      fake.failing(key)
        ? Promise.reject(new Error('ClientOfflineError'))
        : Promise.resolve(values.get(key)),
    stores: [
      {
        set: (key: string, value: unknown) => Promise.resolve(keep(key, value)),
      },
    ],
  } as unknown as Cache;
  return fake;
}

/** A Redis client: connected unless told otherwise, and says "ready" when it is back. */
function fakeClient(state: object = {}) {
  return Object.assign(new EventEmitter(), { isReady: true }, state);
}

function connection(client: object | null): RedisConnection {
  return { client } as unknown as RedisConnection;
}

/** Lets what a 'ready' listener started finish. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

const ORG = 'org-1';

describe('CacheService', () => {
  it('caches nothing without Redis: every read loads', async () => {
    const { store, values } = fakeStore();
    const cache = new CacheService(store, connection(null));
    const load = vi.fn().mockResolvedValue({ products: 12 });

    await cache.remember(ORG, 'dashboard', 30_000, load);
    await cache.remember(ORG, 'dashboard', 30_000, load);

    expect(load).toHaveBeenCalledTimes(2);
    expect(values.size).toBe(0);
    expect(cache.enabled).toBe(false);
  });

  it('serves a second read from the cache', async () => {
    const { store } = fakeStore();
    const cache = new CacheService(store, connection(fakeClient()));
    const load = vi.fn().mockResolvedValue({ products: 12 });

    const first = await cache.remember(ORG, 'dashboard', 30_000, load);
    const second = await cache.remember(ORG, 'dashboard', 30_000, load);

    expect(load).toHaveBeenCalledTimes(1);
    expect(second).toEqual(first);
  });

  it('reads again after the organization changes something', async () => {
    const { store } = fakeStore();
    const cache = new CacheService(store, connection(fakeClient()));
    const load = vi
      .fn()
      .mockResolvedValueOnce({ products: 12 })
      .mockResolvedValueOnce({ products: 13 });

    await cache.remember(ORG, 'dashboard', 30_000, load);
    await cache.touch(ORG);
    const after = await cache.remember(ORG, 'dashboard', 30_000, load);

    expect(after).toEqual({ products: 13 });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("keeps another organization's entries when one changes", async () => {
    const { store } = fakeStore();
    const cache = new CacheService(store, connection(fakeClient()));
    const load = vi.fn().mockResolvedValue({ products: 4 });

    await cache.remember('org-2', 'dashboard', 30_000, load);
    await cache.touch(ORG);
    await cache.remember('org-2', 'dashboard', 30_000, load);

    expect(load).toHaveBeenCalledTimes(1);
  });

  it('loads from the source when Redis fails, without failing the read', async () => {
    const { store } = fakeStore(true);
    const cache = new CacheService(store, connection(fakeClient()));
    const load = vi.fn().mockResolvedValue({ products: 12 });

    await expect(
      cache.remember(ORG, 'dashboard', 30_000, load),
    ).resolves.toEqual({ products: 12 });
    // Not recorded, and said so rather than thrown.
    await expect(cache.touch(ORG)).resolves.toBe(false);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("skips the cache while Redis isn't connected, without waiting for it", async () => {
    const { store, values } = fakeStore();
    const cache = new CacheService(
      store,
      connection(fakeClient({ isReady: false })),
    );
    const load = vi.fn().mockResolvedValue({ products: 12 });

    await cache.remember(ORG, 'dashboard', 30_000, load);
    await cache.remember(ORG, 'dashboard', 30_000, load);

    expect(load).toHaveBeenCalledTimes(2);
    expect(values.size).toBe(0);
  });

  it('gives up on a store call that hangs, as a miss', async () => {
    const hanging = {
      get: () => new Promise(() => undefined),
      stores: [{ set: () => new Promise(() => undefined) }],
    } as unknown as Cache;
    const cache = new CacheService(hanging, connection(fakeClient()));
    const load = vi.fn().mockResolvedValue({ products: 12 });

    const started = Date.now();
    await expect(
      cache.remember(ORG, 'dashboard', 30_000, load),
    ).resolves.toEqual({ products: 12 });
    // Two calls (reading the revision, starting one), each cut short.
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  it('makes a change it missed count once Redis is back, for every instance', async () => {
    const { store } = fakeStore();
    const client = fakeClient();
    const here = new CacheService(store, connection(client));
    // Another API instance, whose connection stayed up.
    const elsewhere = new CacheService(store, connection(fakeClient()));
    const load = vi
      .fn()
      .mockResolvedValueOnce({ products: 12 })
      .mockResolvedValueOnce({ products: 13 });
    await elsewhere.remember(ORG, 'dashboard', 30_000, load);

    // The change happens while this instance can't reach Redis.
    client.isReady = false;
    await here.touch(ORG);
    client.isReady = true;
    client.emit('ready');
    await settle();

    await expect(
      elsewhere.remember(ORG, 'dashboard', 30_000, load),
    ).resolves.toEqual({ products: 13 });
  });

  it('makes a change Redis refused count before the next read', async () => {
    const fake = fakeStore();
    const cache = new CacheService(fake.store, connection(fakeClient()));
    const load = vi
      .fn()
      .mockResolvedValueOnce({ products: 12 })
      .mockResolvedValueOnce({ products: 13 });
    await cache.remember(ORG, 'dashboard', 30_000, load);

    // Redis fails the write but the connection stays up: no "ready" follows.
    fake.failing = () => true;
    await cache.touch(ORG);
    fake.failing = () => false;

    await expect(
      cache.remember(ORG, 'dashboard', 30_000, load),
    ).resolves.toEqual({ products: 13 });
  });

  it('counts a revision it cannot read as a miss, and keeps nothing under it', async () => {
    const fake = fakeStore();
    const cache = new CacheService(fake.store, connection(fakeClient()));
    const load = vi
      .fn()
      .mockResolvedValueOnce({ products: 12 })
      .mockResolvedValueOnce({ products: 13 });
    await cache.remember(ORG, 'dashboard', 30_000, load);
    await cache.touch(ORG);

    // The revision can't be read (nor written); the entries still can.
    fake.failing = (key) => key.startsWith('rev:');
    const kept = fake.values.size;

    await expect(
      cache.remember(ORG, 'dashboard', 30_000, load),
    ).resolves.toEqual({ products: 13 });
    expect(fake.values.size).toBe(kept);
  });

  describe('status', () => {
    it('is off without Redis', async () => {
      const cache = new CacheService(fakeStore().store, connection(null));
      await expect(cache.status()).resolves.toEqual({
        state: 'off',
        latencyMs: null,
      });
    });

    it('is down while the client is not ready', async () => {
      const cache = new CacheService(
        fakeStore().store,
        connection(fakeClient({ isReady: false })),
      );
      await expect(cache.status()).resolves.toEqual({
        state: 'down',
        latencyMs: null,
      });
    });

    it('is up, with the PING time, when Redis answers', async () => {
      const ping = vi.fn().mockResolvedValue('PONG');
      const cache = new CacheService(
        fakeStore().store,
        connection(fakeClient({ ping })),
      );
      await expect(cache.status()).resolves.toEqual({
        state: 'up',
        latencyMs: expect.any(Number),
      });
    });

    it('is down when PING fails', async () => {
      const ping = vi.fn().mockRejectedValue(new Error('TimeoutReadError'));
      const cache = new CacheService(
        fakeStore().store,
        connection(fakeClient({ ping })),
      );
      await expect(cache.status()).resolves.toMatchObject({ state: 'down' });
    });
  });
});
