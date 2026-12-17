import { Injectable } from '@nestjs/common';
import {
  AuthenticationError,
  PasswordHasher,
  type TokenPair,
  TokenService,
} from '@nestjs/authentication';
import { BusinessRuleError } from '../common/errors/domain-errors.js';
import {
  AuthUsersRepository,
  passwordVersionOf,
} from './auth-users.repository.js';
import { REFRESH_REPLAY_GRACE_MS } from './auth.constants.js';
import type { CurrentUserProfile } from './auth.schemas.js';
import type { AuthUser } from './authenticated-user.js';
import {
  PrismaRefreshTokenStore,
  refreshTokenId,
} from './prisma-refresh-token.store.js';

/** The one answer to every failed sign-in: it never says whether the email or the password was wrong. */
export const INVALID_CREDENTIALS = 'Email or password is incorrect.';

/**
 * Sign-in, token refresh and sign-out. Tokens come from TokenService
 * (@nestjs/authentication): a 15-minute JWT, and a single-use refresh token that
 * rotates on every refresh. A refresh token presented twice means two parties hold
 * it, so its whole sign-in is revoked: unless its answer was lost (see `refresh`).
 */
@Injectable()
export class AuthService {
  /** Refreshes on their way in this process, by token id. */
  private readonly refreshing = new Map<string, Promise<TokenPair>>();

  constructor(
    private readonly users: AuthUsersRepository,
    private readonly passwords: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly refreshTokens: PrismaRefreshTokenStore,
  ) {}

  private async verifyCredentials(email: string, password: string) {
    const found = await this.users.findCredentials(email);
    // Hashes even when the email is unknown (against a dummy hash), so the response
    // time doesn't reveal which emails have an account.
    const valid = await this.passwords.verify(password, found?.passwordHash);
    if (!found || !valid || !found.isActive) {
      throw new AuthenticationError(INVALID_CREDENTIALS, {
        code: 'invalid_credentials',
      });
    }

    return found;
  }

  async signIn(
    email: string,
    password: string,
  ): Promise<{ tokens: TokenPair; user: CurrentUserProfile }> {
    const found = await this.verifyCredentials(email, password);
    if (found.mustChangePassword) {
      throw new AuthenticationError(
        'Replace your temporary password before signing in.',
        {
          code: 'password_change_required',
        },
      );
    }
    const tokens = await this.tokens.issue(found.id, {
      method: 'password',
      claims: { pwv: found.passwordVersion },
    });
    // While the plaintext is at hand: re-hash if the cost was raised since this hash was made.
    const rehashed = this.passwords.needsRehash(found.passwordHash)
      ? await this.passwords.hash(password)
      : undefined;
    await this.users.recordSignIn(found.id, rehashed);

    return { tokens, user: await this.profile(found.id) };
  }

  /** A temporary credential can only be exchanged for a new password, never for a session. */
  async completeFirstPassword(
    email: string,
    password: string,
    newPassword: string,
  ): Promise<void> {
    const found = await this.verifyCredentials(email, password);
    if (!found.mustChangePassword) {
      throw new AuthenticationError(INVALID_CREDENTIALS, {
        code: 'invalid_credentials',
      });
    }
    if (password === newPassword) {
      const message =
        'Choose a password different from your temporary password.';
      throw new BusinessRuleError(message, [{ path: 'newPassword', message }]);
    }
    const changed = await this.users.completeFirstPassword(
      found,
      found.passwordVersion,
      await this.passwords.hash(newPassword),
    );
    if (!changed) {
      throw new AuthenticationError(INVALID_CREDENTIALS, {
        code: 'invalid_credentials',
      });
    }
  }

  /**
   * A new token pair for a refresh token. Refused once the account is deactivated.
   *
   * A refresh whose answer never arrived (the page was left mid-refresh) leaves
   * the client with the token it just spent. So a token replaced less than 30
   * seconds ago whose successor nobody used is exchanged again, instead of
   * ending the sign-in (PrismaRefreshTokenStore.reopenReplacedToken). Copies of
   * one token that arrive together take turns, so the later copy finds the
   * token the first one just replaced, and is treated the same way. Turns are
   * kept per API process: two copies that reach different instances at the
   * same moment still end the sign-in.
   */
  refresh(refreshToken: string): Promise<TokenPair> {
    const id = refreshTokenId(refreshToken);
    const previous = this.refreshing.get(id) ?? Promise.resolve();
    const current = previous
      .catch(() => undefined)
      .then(() => this.rotate(refreshToken, id));
    this.refreshing.set(id, current);
    void current
      .catch(() => undefined)
      .finally(() => {
        if (this.refreshing.get(id) === current) this.refreshing.delete(id);
      });
    return current;
  }

  private async rotate(refreshToken: string, id: string): Promise<TokenPair> {
    await this.refreshTokens.reopenReplacedToken(
      id,
      new Date(),
      REFRESH_REPLAY_GRACE_MS,
    );
    return this.tokens.refresh(refreshToken, {
      // Runs before the token is spent: throwing refuses the refresh.
      claims: async (current, userId) => {
        if (
          !(await this.users.findActive(userId, passwordVersionOf(current)))
        ) {
          throw new AuthenticationError('This account is no longer active.', {
            code: 'inactive_user',
          });
        }
        return current;
      },
    });
  }

  /**
   * Changes the signed-in user's password once the current one checks out.
   * Every sign-in of theirs ends, so a stolen session can't outlive the
   * change, and this device gets a fresh one.
   */
  async changePassword(
    user: AuthUser,
    currentPassword: string,
    newPassword: string,
  ): Promise<TokenPair> {
    const userId = user.id;
    const hash = await this.users.passwordHash(userId);
    const valid = await this.passwords.verify(
      currentPassword,
      hash ?? undefined,
    );
    if (!hash || !valid) {
      const message = 'Current password is incorrect.';
      throw new BusinessRuleError(message, [
        { path: 'currentPassword', message },
      ]);
    }
    const passwordVersion = await this.users.setPasswordHash(
      user,
      await this.passwords.hash(newPassword),
    );
    await this.tokens.revokeAll(userId);
    return this.tokens.issue(userId, {
      method: 'password',
      claims: { pwv: passwordVersion },
    });
  }

  /** Ends this device's sign-in. Unknown or spent tokens are ignored, not reported. */
  async signOut(refreshToken: string | undefined): Promise<void> {
    if (refreshToken) await this.tokens.revoke(refreshToken);
  }

  async profile(userId: string): Promise<CurrentUserProfile> {
    const user = await this.users.profile(userId);
    if (!user) {
      throw new AuthenticationError('Unknown or deactivated user', {
        code: 'invalid_token',
      });
    }
    return user;
  }
}
