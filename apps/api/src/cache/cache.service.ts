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
 * change makes them all stale at once, with nothing to list or delete.
 */
@Injectable()
export class CacheService {
  constructor(
    @Inject(CACHE_MANAGER) private readonly store: Cache,
    private readonly redis: RedisConnection,
  ) {}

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

  /** `ttlMs` undefined: kept until Redis restarts. Not kept if Redis fails. */
  async set(key: string, value: unknown, ttlMs?: number): Promise<void> {
    if (!this.ready) return;
    await within(
      this.store.set(key, value, ttlMs).then(() => undefined),
      undefined,
    );
  }

  /** The organization's current revision ('0' before its first change). */
  async revision(organizationId: string): Promise<string> {
    return (await this.get<string>(revisionKey(organizationId))) ?? '0';
  }

  /** Makes everything cached for the organization stale. */
  async touch(organizationId: string): Promise<void> {
    await this.set(revisionKey(organizationId), randomUUID());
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
