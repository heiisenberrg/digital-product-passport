import { Injectable } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerRequest } from '@nestjs/throttler';
import { normalizeEmail } from './auth-users.repository.js';

/**
 * Limits sign-in attempts (5 a minute, see AppModule) per client IP and email:
 * slows down password guessing on one account without letting one noisy client
 * lock everyone out. `req.ip` is the real client behind the web app's proxy
 * (TRUST_PROXY); the body is already parsed when guards run.
 */
@Injectable()
export class SignInThrottlerGuard extends ThrottlerGuard {
  /** Only the "sign-in" limit applies here, not the tracking routes'. */
  protected override handleRequest(
    request: ThrottlerRequest,
  ): Promise<boolean> {
    if (request.throttler.name !== 'sign-in') return Promise.resolve(true);
    return super.handleRequest(request);
  }

  protected override getErrorMessage(): Promise<string> {
    return Promise.resolve('Too many sign-in attempts. Try again in a minute.');
  }

  protected override getTracker(
    request: Record<string, unknown>,
  ): Promise<string> {
    const body = request['body'] as { email?: unknown } | undefined;
    const email =
      typeof body?.email === 'string' ? normalizeEmail(body.email) : '';
    return Promise.resolve(`${String(request['ip'])}|${email}`);
  }
}
