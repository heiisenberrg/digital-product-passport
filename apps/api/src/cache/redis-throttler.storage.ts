import { Logger } from '@nestjs/common';
import {
  type ThrottlerStorage,
  ThrottlerStorageService,
} from '@nestjs/throttler';
import type { RedisClient } from './redis.connection.js';

type ThrottlerStorageRecord = Awaited<
  ReturnType<ThrottlerStorage['increment']>
>;

/**
 * One request against a limit, atomically: a fixed window of `ttl` ms counted
 * in KEYS[1]; going over the limit blocks for `blockDuration` ms (KEYS[2]),
 * after which counting starts again. Returns hits, ms left in the window,
 * blocked (1/0) and ms left blocked.
 */
const INCREMENT = `
local ttl = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
local block = tonumber(ARGV[3])
local blocked = redis.call('PTTL', KEYS[2])
if blocked > 0 then
  local hits = tonumber(redis.call('GET', KEYS[1]) or '0')
  return { hits, math.max(redis.call('PTTL', KEYS[1]), 0), 1, blocked }
end
local hits = redis.call('INCR', KEYS[1])
local expires = redis.call('PTTL', KEYS[1])
if expires < 0 then
  redis.call('PEXPIRE', KEYS[1], ttl)
  expires = ttl
end
if hits > limit then
  if block <= 0 then
    return { hits, expires, 1, expires }
  end
  redis.call('SET', KEYS[2], '1', 'PX', block)
  -- The count ends with the block, so the next window starts fresh.
  redis.call('PEXPIRE', KEYS[1], block)
  return { hits, block, 1, block }
end
return { hits, expires, 0, 0 }
`;

/**
 * The rate limits' counters in Redis, so every API instance counts the same
 * requests. If Redis can't answer, this request is counted in memory instead
 * (per instance, as before Redis): a limit never fails a request.
 */
export class RedisThrottlerStorage implements ThrottlerStorage {
  private readonly memory = new ThrottlerStorageService();
  private readonly logger = new Logger(RedisThrottlerStorage.name);
  private failing = false;

  constructor(private readonly client: RedisClient) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const base = `throttle:${throttlerName}:${key}`;
    try {
      const reply = (await this.client.eval(INCREMENT, {
        keys: [base, `${base}:block`],
        arguments: [String(ttl), String(limit), String(blockDuration)],
      })) as number[];
      const [totalHits = 0, expiresMs = 0, blocked = 0, blockMs = 0] = reply;
      this.failing = false;
      return {
        totalHits,
        timeToExpire: Math.ceil(expiresMs / 1000),
        isBlocked: blocked === 1,
        timeToBlockExpire: Math.ceil(blockMs / 1000),
      };
    } catch (error) {
      if (!this.failing) {
        this.failing = true;
        this.logger.warn(
          `Rate limits counted in memory while Redis is unavailable (${(error as Error).message}).`,
        );
      }
      return this.memory.increment(
        key,
        ttl,
        limit,
        blockDuration,
        throttlerName,
      );
    }
  }
}
