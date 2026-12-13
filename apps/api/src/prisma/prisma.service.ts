import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import type { Env } from '../config/env.schema.js';
import { PrismaClient } from '../generated/prisma/client.js';

/**
 * The API's single database client.
 *
 * Nest creates exactly one instance and injects it wherever it is asked for, so the whole
 * app shares one connection pool. Prisma 7 reaches Postgres through the standard `pg`
 * driver, wrapped by the PrismaPg adapter.
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(config: ConfigService<Env, true>) {
    super({
      adapter: new PrismaPg({
        connectionString: config.get('DATABASE_URL', { infer: true }),
        // Give up on a new connection after 5 s instead of waiting forever.
        connectionTimeoutMillis: 5_000,
      }),
    });
  }

  /** Runs when the app starts: connect now, so a bad DATABASE_URL fails at boot. */
  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  /** Runs when the app stops (needs app.enableShutdownHooks()): close connections cleanly. */
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
