import { Injectable } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerRequest } from '@nestjs/throttler';
import { normalizeEmail } from './auth-users.repository.js';

/**
 * Limits sign-in attempts (see AppModule): 5 a minute per client IP and email
 * slows down password guessing on one account without letting one noisy client
 * lock everyone out; 20 a minute per IP, whatever the email, stops one client
 * trying a password on many accounts (each try costs a deliberately slow
 * hash). `req.ip` is the real client behind the web app's proxy
 * (TRUST_PROXY); the body is already parsed when guards run.
 */
@Injectable()
export class SignInThrottlerGuard extends ThrottlerGuard {
  /** Only the sign-in limits apply here, not the tracking routes'. */
  protected override handleRequest(
    request: ThrottlerRequest,
  ): Promise<boolean> {
    switch (request.throttler.name) {
      case 'sign-in':
        return super.handleRequest(request);
      case 'sign-in-address':
        return super.handleRequest({
          ...request,
          getTracker: (req) => Promise.resolve(String(req['ip'])),
        });
      default:
        return Promise.resolve(true);
    }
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
