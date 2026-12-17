import { Injectable } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerRequest } from '@nestjs/throttler';
import type { AuthUser } from './authenticated-user.js';

/**
 * Limits password changes (see AppModule) to 5 a minute per signed-in person.
 * Each try checks the current password with a deliberately slow hash, so
 * without a limit someone holding a stolen session could guess it at full
 * speed. Counted per person, not per address: the session is what's stolen.
 * Runs after sign-in is checked, so the request already has its user.
 */
@Injectable()
export class PasswordThrottlerGuard extends ThrottlerGuard {
  /** Only the "password" limit applies here, not sign-in's or tracking's. */
  protected override handleRequest(
    request: ThrottlerRequest,
  ): Promise<boolean> {
    if (request.throttler.name !== 'password') return Promise.resolve(true);
    return super.handleRequest(request);
  }

  protected override getTracker(
    request: Record<string, unknown>,
  ): Promise<string> {
    const user = request['user'] as AuthUser | undefined;
    return Promise.resolve(user?.id ?? String(request['ip']));
  }

  protected override getErrorMessage(): Promise<string> {
    return Promise.resolve(
      'Too many password attempts. Try again in a minute.',
    );
  }
}
