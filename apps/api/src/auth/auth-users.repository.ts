import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { recordChange } from '../audit/audit-log.js';
import type { AuthUser } from './authenticated-user.js';
import type { CurrentUserProfile } from './auth.schemas.js';

const AUTH_USER = {
  id: true,
  organizationId: true,
  email: true,
  name: true,
  role: true,
} satisfies Prisma.UserSelect;

/** Emails are stored trimmed and lowercase (a CHECK enforces it): look them up the same way. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

const isUuid = (value: string): boolean => z.uuid().safeParse(value).success;

/**
 * The password version an access token was issued under (its `pwv` claim).
 * Tokens issued before versions existed carry none: they count as 0, which
 * matches a user whose password hasn't changed since.
 */
export function passwordVersionOf(claims: Record<string, unknown>): number {
  const version = claims['pwv'];
  return typeof version === 'number' ? version : 0;
}

/** The user reads and writes that sign-in and every signed-in request need. */
@Injectable()
export class AuthUsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * An active user, or `null`: unknown, deactivated, not an id at all, or
   * signed in before their password last changed (`passwordVersion`, from the
   * token: see passwordVersionOf).
   */
  async findActive(
    id: string,
    passwordVersion: number,
  ): Promise<AuthUser | null> {
    if (!isUuid(id)) return null;
    return this.prisma.user.findFirst({
      where: { id, isActive: true, mustChangePassword: false, passwordVersion },
      select: AUTH_USER,
    });
  }

  /** What sign-in checks a password against. Includes deactivated users: sign-in refuses them. */
  findCredentials(email: string) {
    return this.prisma.user.findUnique({
      where: { email: normalizeEmail(email) },
      select: {
        ...AUTH_USER,
        passwordHash: true,
        isActive: true,
        passwordVersion: true,
        mustChangePassword: true,
      },
    });
  }

  /** Only one submission can consume a temporary password, even across API replicas. */
  completeFirstPassword(
    user: AuthUser,
    version: number,
    passwordHash: string,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.user.updateMany({
        where: {
          id: user.id,
          isActive: true,
          mustChangePassword: true,
          passwordVersion: version,
        },
        data: {
          passwordHash,
          mustChangePassword: false,
          passwordVersion: { increment: 1 },
        },
      });
      if (!result.count) return false;
      await tx.refreshTokenFamily.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await recordChange(tx, user, {
        action: 'PASSWORD_CHANGED',
        entity: { type: 'USER', id: user.id, name: user.name },
      });
      return true;
    });
  }

  /**
   * Stamps the sign-in time and records the sign-in in the audit log; also
   * stores a fresh hash when the cost was raised since the last one.
   */
  recordSignIn(user: AuthUser, rehashed?: string): Promise<void> {
    return this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          lastLoginAt: new Date(),
          ...(rehashed !== undefined && { passwordHash: rehashed }),
        },
      });
      await recordChange(tx, user, {
        action: 'SIGNED_IN',
        entity: { type: 'USER', id: user.id, name: user.name },
      });
    });
  }

  /** An active user's password hash, to check before they change it. */
  async passwordHash(id: string): Promise<string | null> {
    const user = await this.prisma.user.findFirst({
      where: { id, isActive: true },
      select: { passwordHash: true },
    });
    return user?.passwordHash ?? null;
  }

  /**
   * Saves a user's own new password, and its audit log entry. Returns the new
   * password version, for the tokens of the sign-in that changed it.
   */
  setPasswordHash(user: AuthUser, passwordHash: string): Promise<number> {
    return this.prisma.$transaction(async (tx) => {
      const { passwordVersion } = await tx.user.update({
        where: { id: user.id },
        data: { passwordHash, passwordVersion: { increment: 1 } },
        select: { passwordVersion: true },
      });
      await recordChange(tx, user, {
        action: 'PASSWORD_CHANGED',
        entity: { type: 'USER', id: user.id, name: user.name },
      });
      return passwordVersion;
    });
  }

  /** The signed-in user as the back office shows them (name, role, organization). */
  profile(id: string): Promise<CurrentUserProfile | null> {
    return this.prisma.user.findFirst({
      where: { id, isActive: true },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        organization: { select: { id: true, name: true } },
      },
    });
  }
}
