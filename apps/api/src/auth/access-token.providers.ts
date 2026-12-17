import { Injectable, type ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AuthenticationError,
  AuthenticationProvider,
  AuthenticationRegistry,
  type AuthenticationResult,
  JwtBearerProvider,
  type JwtClaims,
  JwtVerifier,
} from '@nestjs/authentication';
import type { Env } from '../config/env.schema.js';
import { accessTokenVerifier } from './auth.constants.js';
import { ACCESS_TOKEN_COOKIE, readCookie } from './auth-cookies.js';
import {
  AuthUsersRepository,
  passwordVersionOf,
} from './auth-users.repository.js';
import type { AuthUser } from './authenticated-user.js';

/**
 * `Authorization: Bearer <access token>`: what Swagger UI and API clients send.
 * Runs first. The token says who; the user is then loaded, so a deactivated
 * account, or a token from before the password last changed, is refused even
 * while the token is still valid.
 */
@Injectable()
export class BearerTokenProvider extends JwtBearerProvider<AuthUser> {
  constructor(
    private readonly users: AuthUsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super(); // verifies the tokens TokenService signs (the module's `accessToken` options)
    registry.registerProvider(this, { order: 0 });
  }

  protected validate(claims: JwtClaims): Promise<AuthUser | null> | null {
    return claims.sub
      ? this.users.findActive(claims.sub, passwordVersionOf(claims))
      : null;
  }
}

/**
 * The same access token, from the httpOnly `access_token` cookie: what the web app
 * sends. Runs when there is no Authorization header.
 */
@Injectable()
export class CookieTokenProvider extends AuthenticationProvider<
  AuthUser,
  JwtClaims
> {
  private readonly verifier: JwtVerifier;

  constructor(
    private readonly users: AuthUsersRepository,
    registry: AuthenticationRegistry,
    config: ConfigService<Env, true>,
  ) {
    super();
    this.verifier = new JwtVerifier(
      accessTokenVerifier(config.get('JWT_SECRET', { infer: true })),
    );
    registry.registerProvider(this, { order: 1 });
  }

  async authenticate(
    context: ExecutionContext,
  ): Promise<AuthenticationResult<AuthUser, JwtClaims> | null> {
    if (context.getType() !== 'http') return null;
    const token = readCookie(
      this.header(context, 'cookie'),
      ACCESS_TOKEN_COOKIE,
    );
    if (!token) return null;

    // An expired or forged token throws JwtError (an AuthenticationError): 401.
    const claims = await this.verifier.verify(token);
    const user = claims.sub
      ? await this.users.findActive(claims.sub, passwordVersionOf(claims))
      : null;
    if (!user) {
      throw new AuthenticationError('Unknown or deactivated user', {
        code: 'invalid_token',
      });
    }
    return { user, session: claims };
  }
}
