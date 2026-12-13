import {
  Controller,
  Get,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface HealthStatus {
  status: 'ok' | 'error';
  database: 'up' | 'down';
}

/**
 * GET /health: is the API alive, and can it reach the database?
 *
 * Docker (web waits for api to be healthy) and hosting platforms call this.
 * They read the HTTP status code: 200 = healthy, 503 = unhealthy.
 */
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check(): Promise<HealthStatus> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', database: 'up' };
    } catch (error) {
      this.logger.warn(`Database health check failed: ${describeError(error)}`);
      const body: HealthStatus = { status: 'error', database: 'down' };
      throw new ServiceUnavailableException(body);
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
