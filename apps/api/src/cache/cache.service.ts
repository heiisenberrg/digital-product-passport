import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import {
  REDIS_COMMAND_TIMEOUT_MS,
  RedisConnection,
} from './redis.connection.js';

/** off: no REDIS_URL; down: configured but unreachable. */
export type CacheState = 'off' | 'up' | 'down';

/**
 * A store call's answer, or `fallback` once Redis has had its time: the Keyv
 * store waits for a lost connection to come back, a request mustn't.
 */
async function within<T>(call: Promise<T>, fallback: T): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), REDIS_COMMAND_TIMEOUT_MS + 50);
  });
  try {
    return await Promise.race([call.catch(() => fallback), late]);
  } finally {
    clearTimeout(timer);
  }
}

/** Where an organization's revision is kept. */
function revisionKey(organizationId: string): string {
  return `rev:${organizationId}`;
}

/**
 * Cache-aside over Redis (cache-manager with a Keyv Redis store). A cache
 * failure is never the request's failure: a read that can't reach Redis is a
 * miss, a write that can't is skipped, and without REDIS_URL nothing is cached.
 *
 * Staleness: each organization has a revision, a random token that changes
 * after every successful change in its back office (CacheRevisionInterceptor).
 * An organization's cached reads carry the revision they were read under, so a
 * change makes them all stale at once, with nothing to list or delete. A
 * change Redis didn't record is recorded again once it can be, and while the
 * revision is unknown nothing is read from the cache.
 */
@Injectable()
export class CacheService {
  /**
   * Organizations whose last change Redis didn't record: their entries are
   * still current there, so the change is recorded again at the next chance.
   */
  private readonly untouched = new Set<string>();

  constructor(
    @Inject(CACHE_MANAGER) private readonly store: Cache,
    private readonly redis: RedisConnection,
  ) {
    // Back after an outage: the changes made meanwhile count now, for every
    // API instance, including those whose own connection stayed up.
    redis.client?.on('ready', () => void this.touchAgain());
  }

  /** Redis is configured (it may still be down). */
  get enabled(): boolean {
    return this.redis.client !== null;
  }

  /** Connected right now: otherwise the cache is skipped, not waited for. */
  private get ready(): boolean {
    return this.redis.client?.isReady === true;
  }

  async get<T>(key: string): Promise<T | undefined> {
    if (!this.ready) return undefined;
    const value = await within(this.store.get<T>(key), undefined);
    return value ?? undefined;
  }

  /**
   * Keeps a value; true once Redis has. `ttlMs` undefined: kept until Redis
   * restarts. Written to the Keyv store itself, which says whether Redis took
   * it: cache-manager answers with the value either way.
   */
  async set(key: string, value: unknown, ttlMs?: number): Promise<boolean> {
    if (!this.ready) return false;
    const writes = this.store.stores.map((store) =>
      store.set(key, value, ttlMs),
    );
    return within(
      Promise.all(writes).then((kept) => kept.every(Boolean)),
      false,
    );
  }

  /**
   * The organization's current revision, or undefined when Redis can't say:
   * then nothing may be read from the cache or kept in it. A revision that
   * can't be read looks the same as none (Redis restarted), so either way a
   * new one is started: a fresh token never matches an old entry.
   */
  async revision(organizationId: string): Promise<string | undefined> {
    // A change Redis missed comes first, or this read could match an entry it made stale.
    if (this.untouched.has(organizationId)) {
      if (!(await this.touch(organizationId))) return undefined;
    }
    const key = revisionKey(organizationId);
    const current = await this.get<string>(key);
    if (current !== undefined) return current;
    const fresh = randomUUID();
    return (await this.set(key, fresh)) ? fresh : undefined;
  }

  /**
   * Makes everything cached for the organization stale; true once Redis has
   * recorded it. If it hasn't, the organization is remembered and touched
   * again when Redis is back, or before its next cached read.
   */
  async touch(organizationId: string): Promise<boolean> {
    const recorded = await this.set(revisionKey(organizationId), randomUUID());
    if (recorded) this.untouched.delete(organizationId);
    else this.untouched.add(organizationId);
    return recorded;
  }

  private async touchAgain(): Promise<void> {
    // touch() deletes from the Set as it goes; a Set's loop allows that.
    for (const organizationId of this.untouched) {
      await this.touch(organizationId);
    }
  }

  /**
   * An organization's read, from the cache while nothing in the organization
   * has changed and for at most `ttlMs`; otherwise loaded and kept. The
   * revision is read before loading, so a change committed meanwhile can't be
   * hidden behind it.
   */
  async remember<T>(
    organizationId: string,
    name: string,
    ttlMs: number,
    load: () => Promise<T>,
  ): Promise<T> {
    if (!this.enabled) return load();
    const revision = await this.revision(organizationId);
    if (revision === undefined) return load();
    const key = `${name}:${organizationId}:${revision}`;
    const cached = await this.get<T>(key);
    if (cached !== undefined) return cached;
    const value = await load();
    await this.set(key, value, ttlMs);
    return value;
  }

  /** For the health check: is Redis answering, and how fast. */
  async status(): Promise<{ state: CacheState; latencyMs: number | null }> {
    const { client } = this.redis;
    if (!client) return { state: 'off', latencyMs: null };
    if (!client.isReady) return { state: 'down', latencyMs: null };
    const started = performance.now();
    try {
      await client.ping();
      return {
        state: 'up',
        latencyMs: Math.round(performance.now() - started),
      };
    } catch {
      return { state: 'down', latencyMs: null };
    }
  }
}
