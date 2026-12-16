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

/** The user reads and writes that sign-in and every signed-in request need. */
@Injectable()
export class AuthUsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** An active user, or `null`: unknown, deactivated, or not an id at all. */
  async findActive(id: string): Promise<AuthUser | null> {
    if (!isUuid(id)) return null;
    return this.prisma.user.findFirst({
      where: { id, isActive: true },
      select: AUTH_USER,
    });
  }

  /** What sign-in checks a password against. Includes deactivated users: sign-in refuses them. */
  findCredentials(email: string) {
    return this.prisma.user.findUnique({
      where: { email: normalizeEmail(email) },
      select: { ...AUTH_USER, passwordHash: true, isActive: true },
    });
  }

  /** Stamps the sign-in time; also stores a fresh hash when the cost was raised since the last one. */
  async recordSignIn(id: string, rehashed?: string): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: {
        lastLoginAt: new Date(),
        ...(rehashed !== undefined && { passwordHash: rehashed }),
      },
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

  /** Saves a user's own new password, and its audit log entry. */
  async setPasswordHash(user: AuthUser, passwordHash: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
      await recordChange(tx, user, {
        action: 'PASSWORD_CHANGED',
        entity: { type: 'USER', id: user.id, name: user.name },
      });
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
