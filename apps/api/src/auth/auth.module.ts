import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { ThrottlerModule } from '@nestjs/throttler';
import type { Env } from '../config/env.schema.js';
import {
  BearerTokenProvider,
  CookieTokenProvider,
} from './access-token.providers.js';
import { accessTokenSigner, REFRESH_TOKEN_OPTIONS } from './auth.constants.js';
import { AccountController } from './account.controller.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthUsersRepository } from './auth-users.repository.js';
import { PrismaRefreshTokenStore } from './prisma-refresh-token.store.js';

/**
 * Who is calling (authentication) and what they may do (authorization).
 *
 * Both register a global guard, so every route is closed by default:
 * - a route opts out with `@Public()` (sign-in, health, the public passport page);
 * - a signed-in route states who may call it: `@Can(Policy, 'ability')`, or
 *   `@Can.Anyone()` for any signed-in user. A route with neither is refused.
 */
@Module({
  imports: [
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        accessToken: accessTokenSigner(
          config.get('JWT_SECRET', { infer: true }),
        ),
        refreshToken: REFRESH_TOKEN_OPTIONS,
        // The real cost (scrypt N=2^17, ~100 ms a hash) would make each sign-in test
        // slow; tests use the cheapest allowed. Production hashes keep the full cost.
        ...(config.get('NODE_ENV', { infer: true }) === 'test' && {
          password: { logN: 10 },
        }),
      }),
    }),
    AuthorizationModule.forRoot(),
    // Only routes with a ThrottlerGuard are limited: today, sign-in.
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'sign-in', ttl: 60_000, limit: 5 }],
      errorMessage: 'Too many sign-in attempts. Try again in a minute.',
    }),
  ],
  controllers: [AuthController, AccountController],
  providers: [
    AuthService,
    AuthUsersRepository,
    BearerTokenProvider,
    CookieTokenProvider,
    PrismaRefreshTokenStore,
  ],
})
export class AuthModule {}
