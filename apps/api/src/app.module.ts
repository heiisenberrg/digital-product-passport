import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { AnalyticsModule } from './analytics/analytics.module.js';
import { AuditModule } from './audit/audit.module.js';
import { CachingModule, RedisModule } from './cache/caching.module.js';
import { RedisConnection } from './cache/redis.connection.js';
import { RedisThrottlerStorage } from './cache/redis-throttler.storage.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { FilesModule } from './files/files.module.js';
import { ErrorResponseFilter } from './common/http/error-response.filter.js';
import { RequestContextInterceptor } from './common/http/request-context.js';
import { RequestValidationException } from './common/http/request-validation.exception.js';
import { type Env, validateEnv } from './config/env.schema.js';
import { loggerConfig } from './config/logger.config.js';
import { HealthModule } from './health/health.module.js';
import { OrganizationModule } from './organization/organization.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ProductsModule } from './products/products.module.js';
import { PassportsModule } from './passports/passports.module.js';
import { TrackingModule } from './tracking/tracking.module.js';
import { UsersModule } from './users/users.module.js';

/** The root module: everything the API is made of is imported here. */
@Module({
  imports: [
    // Loads apps/api/.env, validates it with Zod, and makes ConfigService injectable everywhere.
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),
    // One JSON log line per request, with a request id (see logger.config.ts).
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        loggerConfig({
          NODE_ENV: config.get('NODE_ENV', { infer: true }),
          LOG_LEVEL: config.get('LOG_LEVEL', { infer: true }),
        }),
    }),
    PrismaModule,
    // Redis (optional) and the cache on it: public passports, the dashboard
    // and analytics (see CacheService).
    CachingModule,
    // Request limits, counted in Redis when there is one (shared by every API
    // instance), in memory otherwise. Only routes with a ThrottlerGuard are
    // limited, each guard by its own throttlers: SignInThrottlerGuard (5 a
    // minute per IP and email, and 20 a minute per IP whatever the email),
    // TrackingThrottlerGuard and ScanThrottlerGuard (60 a minute per IP, the
    // view beacon and QR scans together; past it a scan forwards unrecorded),
    // PasswordThrottlerGuard (5 password changes a minute per signed-in
    // person) and
    // PublicThrottlerGuard (per IP, each route on its own: 120 a minute for
    // the passport's QR code, 300 for the passport, 1,200 for its files).
    ThrottlerModule.forRootAsync({
      imports: [RedisModule],
      inject: [RedisConnection],
      useFactory: (redis: RedisConnection) => ({
        throttlers: [
          { name: 'sign-in', ttl: 60_000, limit: 5 },
          { name: 'sign-in-address', ttl: 60_000, limit: 20 },
          { name: 'tracking', ttl: 60_000, limit: 60 },
          { name: 'password', ttl: 60_000, limit: 5 },
          { name: 'public', ttl: 60_000, limit: 120 },
        ],
        storage: redis.client
          ? new RedisThrottlerStorage(redis.client)
          : undefined,
      }),
    }),
    // Global guards: every route needs a signed-in user unless marked @Public().
    AuthModule,
    CatalogModule,
    OrganizationModule,
    UsersModule,
    PassportsModule,
    TrackingModule,
    AnalyticsModule,
    DashboardModule,
    FilesModule,
    ProductsModule,
    AuditModule,
    HealthModule,
  ],
  providers: [
    // Every body, query and param declared with `{ schema }` is checked against its Zod
    // schema before the handler runs. A mismatch becomes a 400 with one error per field.
    {
      provide: APP_PIPE,
      useValue: new StandardSchemaValidationPipe({
        exceptionFactory: (issues) => new RequestValidationException(issues),
      }),
    },
    // Every error leaves the API as RFC 9457 problem+json.
    { provide: APP_FILTER, useClass: ErrorResponseFilter },
    // Keeps the request at hand while it is handled, so audit log entries can
    // note its id and the client's address (request-context.ts).
    { provide: APP_INTERCEPTOR, useClass: RequestContextInterceptor },
  ],
})
export class AppModule {}
