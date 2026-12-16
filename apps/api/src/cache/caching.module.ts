import { Global, Module } from '@nestjs/common';
import { CacheModule, type CacheModuleOptions } from '@nestjs/cache-manager';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { createKeyv } from '@keyv/redis';
import { CacheRevisionInterceptor } from './cache-revision.interceptor.js';
import { CacheService } from './cache.service.js';
import { RedisConnection } from './redis.connection.js';

/** The Redis connection (or none, without REDIS_URL), for whoever needs it. */
@Global()
@Module({
  providers: [RedisConnection],
  exports: [RedisConnection],
})
export class RedisModule {}

/**
 * Caching: cache-manager with one Keyv store on the shared Redis connection
 * (no in-memory layer, so every API instance sees the same entries and the
 * same invalidation), CacheService for cache-aside reads, and the interceptor
 * that makes an organization's entries stale when it changes something.
 */
@Global()
@Module({
  imports: [
    RedisModule,
    CacheModule.registerAsync({
      imports: [RedisModule],
      inject: [RedisConnection],
      useFactory: (redis: RedisConnection): CacheModuleOptions => {
        // Without Redis, CacheService caches nothing; the default store goes unused.
        if (!redis.client) return {};
        const store = createKeyv(redis.client, {
          namespace: 'dpp',
          throwOnConnectError: false,
          throwOnErrors: false,
        });
        // RedisConnection reports outages; a listener keeps Keyv from throwing.
        store.on('error', () => undefined);
        return { stores: [store] };
      },
    }),
  ],
  providers: [
    CacheService,
    { provide: APP_INTERCEPTOR, useClass: CacheRevisionInterceptor },
  ],
  exports: [CacheService],
})
export class CachingModule {}
