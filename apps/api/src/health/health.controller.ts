import { Controller, Get, HttpStatus, Logger, Res } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { z } from 'zod';
import { CacheService } from '../cache/cache.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const healthStatusSchema = z
  .object({
    status: z.enum(['ok', 'error']),
    database: z.enum(['up', 'down']),
    /** How long the database check (`SELECT 1`) took; null when it failed. */
    databaseLatencyMs: z.number().int().nonnegative().nullable(),
    /**
     * Redis, for the cache and the rate limits: "off" without REDIS_URL. The API
     * works without it (reads come from the database), so "down" alone doesn't
     * make it unhealthy.
     */
    cache: z.enum(['up', 'down', 'off']),
    /** How long Redis took to answer PING; null unless it is up. */
    cacheLatencyMs: z.number().int().nonnegative().nullable(),
  })
  .meta({ id: 'HealthStatus' });

export type HealthStatus = z.infer<typeof healthStatusSchema>;

/**
 * How long the database check may take. A database that hangs, rather than
 * refusing, would otherwise hold the answer for the pool's 5 s connection
 * timeout, past the status page's 3 s: it would show "API unreachable"
 * instead of "database down".
 */
export const DATABASE_CHECK_TIMEOUT_MS = 2_000;

/**
 * GET /health: is the API alive, can it reach the database, and is the cache up?
 *
 * Docker (web waits for api to be healthy), hosting platforms and the web app's
 * System status page call this. They read the HTTP status code: 200 = healthy,
 * 503 = unhealthy. The body has the same shape either way, so the status page can
 * tell "API up, database down" apart from "API unreachable".
 */
@ApiTags('Health')
// Open to anyone: load balancers, Docker and the System status page call it signed out.
@Public()
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Check that the API and its database are up',
    description:
      'Also says whether the cache (Redis) answers. The cache is optional: ' +
      'when it is down the API serves from the database, still 200.',
  })
  @ApiOkResponse({
    description: 'API and database are up.',
    standardSchema: healthStatusSchema,
  })
  @ApiServiceUnavailableResponse({
    description: 'The API is up but cannot reach the database.',
    standardSchema: healthStatusSchema,
  })
  async check(
    @Res({ passthrough: true }) response: Response,
  ): Promise<HealthStatus> {
    const [database, cache] = await Promise.all([
      this.database(),
      this.cache.status(),
    ]);
    if (database.state === 'down') {
      response.status(HttpStatus.SERVICE_UNAVAILABLE);
    }
    return {
      status: database.state === 'up' ? 'ok' : 'error',
      database: database.state,
      databaseLatencyMs: database.latencyMs,
      cache: cache.state,
      cacheLatencyMs: cache.latencyMs,
    };
  }

  private async database(): Promise<{
    state: 'up' | 'down';
    latencyMs: number | null;
  }> {
    const started = performance.now();
    try {
      await timeLimit(
        this.prisma.$queryRaw`SELECT 1`,
        DATABASE_CHECK_TIMEOUT_MS,
      );
      return {
        state: 'up',
        latencyMs: Math.round(performance.now() - started),
      };
    } catch (error) {
      this.logger.warn(`Database health check failed: ${describeError(error)}`);
      return { state: 'down', latencyMs: null };
    }
  }
}

/**
 * The call's answer, or an error once `ms` have passed. The query itself keeps
 * going (it can't be cancelled); its late answer is simply ignored.
 */
async function timeLimit<T>(call: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`No answer in ${ms} ms`)), ms);
  });
  try {
    return await Promise.race([call, late]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * When the database is unreachable, Prisma's `message` is just
 * "Invalid `prisma.$queryRaw()` invocation:". The real reason is in `code`
 * (e.g. ECONNREFUSED), so put the name and code in the log line.
 */
function describeError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const code =
    'code' in error && typeof error.code === 'string' ? ` [${error.code}]` : '';
  const message = error.message.replace(/\s+/g, ' ').trim();
  return `${error.name}${code}: ${message}`;
}
