import { Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@keyv/redis';
import type { Env } from '../config/env.schema.js';

/** How long one command may take before the API goes on without Redis. */
export const REDIS_COMMAND_TIMEOUT_MS = 250;

/**
 * Fails at once while disconnected (no offline queue) and after 250 ms when
 * the server hangs; reconnects with backoff, up to every 10 s.
 */
function createRedisClient(url: string) {
  return createClient({
    url,
    disableOfflineQueue: true,
    commandOptions: { timeout: REDIS_COMMAND_TIMEOUT_MS, rejectInFlight: true },
    socket: {
      connectTimeout: 2_000,
      reconnectStrategy: (retries: number) =>
        Math.min(100 * 2 ** retries, 10_000),
    },
  });
}

export type RedisClient = ReturnType<typeof createRedisClient>;

/**
 * The API's one Redis connection, shared by the cache, the rate limits and the
 * health check; `client` is null without REDIS_URL. Redis is optional: when it
 * is down, commands fail at once (no offline queue) or after 250 ms (a hung
 * server), every caller carries on without it, and the client keeps
 * reconnecting in the background.
 */
@Injectable()
export class RedisConnection implements OnApplicationShutdown {
  readonly client: RedisClient | null;
  private readonly logger = new Logger('Redis');
  private reachable = true;

  constructor(config: ConfigService<Env, true>) {
    const url = config.get('REDIS_URL', { infer: true });
    this.client = url ? this.connect(url) : null;
  }

  private connect(url: string): RedisClient {
    const client = createRedisClient(url);
    // Said once when it goes, once when it's back: not on every retry.
    client.on('error', (error: Error) => {
      if (!this.reachable) return;
      this.reachable = false;
      this.logger.warn(
        `Redis is unreachable (${error.message}); serving from the database until it is back.`,
      );
    });
    client.on('ready', () => {
      if (this.reachable) return;
      this.reachable = true;
      this.logger.log('Redis is reachable again.');
    });
    // Resolves once connected, however long that takes; the app doesn't wait.
    void client.connect().catch(() => undefined);
    return client;
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.client?.isOpen) await this.client.close().catch(() => undefined);
  }
}
