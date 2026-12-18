import type { TokenPair } from '@nestjs/authentication';
import type { CookieOptions, Response } from 'express';
import { REFRESH_TOKEN_TTL_MS } from './auth.constants.js';

/** Holds the access token (a JWT, 15 minutes). */
export const ACCESS_TOKEN_COOKIE = 'access_token';
/** Holds the refresh token (opaque, single use, 7 days). Its presence is what the web app's route guard checks. */
export const REFRESH_TOKEN_COOKIE = 'refresh_token';

/**
 * The value of one cookie in a `Cookie` request header, or `undefined`.
 * Express doesn't parse cookies itself, and two names are all the API reads.
 */
export function readCookie(
  header: string | undefined,
  name: string,
): string | undefined {
  if (!header) return undefined;
  for (const pair of header.split(';')) {
    const separator = pair.indexOf('=');
    if (separator === -1 || pair.slice(0, separator).trim() !== name) continue;
    let value = pair.slice(separator + 1).trim();
    if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
      value = value.slice(1, -1);
    }
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return undefined;
}

/**
 * Writes and clears the two auth cookies. Both are:
 * - httpOnly: page scripts can't read them, so an XSS bug can't steal a session. For
 *   the same reason a refresh leaves the access token out of its body; only answers
 *   that need the password (sign-in, a password change) carry it, for API clients;
 * - SameSite=Lax: not sent on cross-site POSTs (CSRF), still sent when following a link;
 * - Secure when the app is served over https;
 * - Path=/: the web app's route guard needs to see the refresh cookie on page requests.
 */
export class AuthCookies {
  constructor(private readonly secure: boolean) {}

  set(response: Response, tokens: TokenPair): void {
    response.cookie(ACCESS_TOKEN_COOKIE, tokens.accessToken, {
      ...this.base(),
      maxAge: tokens.expiresIn * 1000,
    });
    response.cookie(REFRESH_TOKEN_COOKIE, tokens.refreshToken, {
      ...this.base(),
      maxAge: REFRESH_TOKEN_TTL_MS,
    });
  }

  clear(response: Response): void {
    response.clearCookie(ACCESS_TOKEN_COOKIE, this.base());
    response.clearCookie(REFRESH_TOKEN_COOKIE, this.base());
  }

  private base(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.secure,
      path: '/',
    };
  }
}
