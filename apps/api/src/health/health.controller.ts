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
import { PrismaService } from '../prisma/prisma.service.js';

export const healthStatusSchema = z
  .object({
    status: z.enum(['ok', 'error']),
    database: z.enum(['up', 'down']),
    /** How long the database check (`SELECT 1`) took; null when it failed. */
    databaseLatencyMs: z.number().int().nonnegative().nullable(),
  })
  .meta({ id: 'HealthStatus' });

export type HealthStatus = z.infer<typeof healthStatusSchema>;

/**
 * GET /health: is the API alive, and can it reach the database?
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

  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Check that the API and its database are up' })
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
    const started = performance.now();
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return {
        status: 'ok',
        database: 'up',
        databaseLatencyMs: Math.round(performance.now() - started),
      };
    } catch (error) {
      this.logger.warn(`Database health check failed: ${describeError(error)}`);
      response.status(HttpStatus.SERVICE_UNAVAILABLE);
      return { status: 'error', database: 'down', databaseLatencyMs: null };
    }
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
