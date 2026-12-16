import type { Cache } from 'cache-manager';
import { CacheService } from './cache.service.js';
import type { RedisConnection } from './redis.connection.js';

/** A store that keeps values in a Map, or fails every call. */
function fakeStore(failing = false) {
  const values = new Map<string, unknown>();
  const fail = () => Promise.reject(new Error('ClientOfflineError'));
  return {
    values,
    store: {
      get: (key: string) =>
        failing ? fail() : Promise.resolve(values.get(key)),
      set: (key: string, value: unknown) => {
        if (failing) return fail();
        values.set(key, value);
        return Promise.resolve(value);
      },
    } as unknown as Cache,
  };
}

function connection(client: object | null): RedisConnection {
  return { client } as unknown as RedisConnection;
}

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
    const cache = new CacheService(store, connection({ isReady: true }));
    const load = vi.fn().mockResolvedValue({ products: 12 });

    const first = await cache.remember(ORG, 'dashboard', 30_000, load);
    const second = await cache.remember(ORG, 'dashboard', 30_000, load);

    expect(load).toHaveBeenCalledTimes(1);
    expect(second).toEqual(first);
  });

  it('reads again after the organization changes something', async () => {
    const { store } = fakeStore();
    const cache = new CacheService(store, connection({ isReady: true }));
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
    const cache = new CacheService(store, connection({ isReady: true }));
    const load = vi.fn().mockResolvedValue({ products: 4 });

    await cache.remember('org-2', 'dashboard', 30_000, load);
    await cache.touch(ORG);
    await cache.remember('org-2', 'dashboard', 30_000, load);

    expect(load).toHaveBeenCalledTimes(1);
  });

  it('loads from the source when Redis fails, without failing the read', async () => {
    const { store } = fakeStore(true);
    const cache = new CacheService(store, connection({ isReady: true }));
    const load = vi.fn().mockResolvedValue({ products: 12 });

    await expect(
      cache.remember(ORG, 'dashboard', 30_000, load),
    ).resolves.toEqual({ products: 12 });
    await expect(cache.touch(ORG)).resolves.toBeUndefined();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("skips the cache while Redis isn't connected, without waiting for it", async () => {
    const { store, values } = fakeStore();
    const cache = new CacheService(store, connection({ isReady: false }));
    const load = vi.fn().mockResolvedValue({ products: 12 });

    await cache.remember(ORG, 'dashboard', 30_000, load);
    await cache.remember(ORG, 'dashboard', 30_000, load);

    expect(load).toHaveBeenCalledTimes(2);
    expect(values.size).toBe(0);
  });

  it('gives up on a store call that hangs, as a miss', async () => {
    const hanging = {
      get: () => new Promise(() => undefined),
      set: () => new Promise(() => undefined),
    } as unknown as Cache;
    const cache = new CacheService(hanging, connection({ isReady: true }));
    const load = vi.fn().mockResolvedValue({ products: 12 });

    const started = Date.now();
    await expect(
      cache.remember(ORG, 'dashboard', 30_000, load),
    ).resolves.toEqual({ products: 12 });
    // Three calls (revision, entry, store), each cut short.
    expect(Date.now() - started).toBeLessThan(2_000);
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
        connection({ isReady: false }),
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
        connection({ isReady: true, ping }),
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
        connection({ isReady: true, ping }),
      );
      await expect(cache.status()).resolves.toMatchObject({ state: 'down' });
    });
  });
});
