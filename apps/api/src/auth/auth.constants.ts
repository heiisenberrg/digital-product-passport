import type {
  JwtSignerOptions,
  JwtVerifierOptions,
  RefreshTokenOptions,
} from '@nestjs/authentication';

/** Who signs the access tokens and who they are for. Both are checked on every token. */
const ISSUER = 'dpp-api';
const AUDIENCE = 'dpp-web';

/** An access token lasts 15 minutes; the client then trades its refresh token for a new pair. */
const ACCESS_TOKEN_TTL = '15m';

/** A refresh token lasts 7 days, and each use replaces it with a new one. */
export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * A refresh token replaced less than this long ago may be exchanged again if
 * its successor was never used: the client most likely never got the answer
 * (the page was left while the refresh was on its way).
 */
export const REFRESH_REPLAY_GRACE_MS = 30_000;

/**
 * How access tokens are signed (TokenService) …
 * HS256 with JWT_SECRET: the API is the only party that signs or reads them.
 */
export function accessTokenSigner(secret: string): JwtSignerOptions {
  return {
    key: secret,
    issuer: ISSUER,
    audience: AUDIENCE,
    ttl: ACCESS_TOKEN_TTL,
  };
}

/** … and checked, by the provider that reads them from the cookie. */
export function accessTokenVerifier(secret: string): JwtVerifierOptions {
  return { key: secret, issuer: ISSUER, audience: AUDIENCE };
}

/**
 * Refresh tokens: 7 days each, and however often they rotate, a sign-in ends after
 * 30 days, when the password is asked for again.
 */
export const REFRESH_TOKEN_OPTIONS: RefreshTokenOptions = {
  ttl: REFRESH_TOKEN_TTL_MS,
  absoluteTtl: '30d',
};
