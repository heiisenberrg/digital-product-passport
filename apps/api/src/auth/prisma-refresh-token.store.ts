import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type RefreshTokenRecord,
  type RefreshTokenStore,
} from '@nestjs/authentication';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * The id TokenService saves a refresh token under: its SHA-256, base64url
 * (`sha256()` of @nestjs/authentication, which the package doesn't export).
 */
export function refreshTokenId(token: string): string {
  return createHash('sha256').update(token).digest('base64url');
}

/** Rolls back a reopening whose checks failed. */
class NotReopened extends Error {}

/**
 * Where TokenService keeps refresh tokens: Postgres, so sign-ins survive a restart
 * and work across API instances. Rows hold a SHA-256 of each token, never the token.
 *
 * The contract (checked by test/refresh-token-store.e2e-spec.ts):
 * - a token is spent once: `markRefreshTokenUsed()` is one conditional UPDATE, so of two
 *   concurrent refreshes exactly one wins and the other is seen as a stolen token;
 * - revoking a family covers tokens saved after it: the flag lives on the family row.
 *
 * One addition, outside the contract: `reopenReplacedToken()`, for a refresh whose
 * answer was lost (AuthService.refresh).
 */
@Injectable()
export class PrismaRefreshTokenStore implements RefreshTokenStore {
  constructor(
    private readonly prisma: PrismaService,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const row = await this.prisma.refreshToken.findUnique({
      where: { id },
      include: { family: { select: { userId: true, expiresAt: true } } },
    });
    if (!row) return undefined;
    // Optional fields come back absent, never null: that is the contract.
    return {
      id: row.id,
      familyId: row.familyId,
      userId: row.family.userId,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      familyExpiresAt: row.family.expiresAt,
      ...(row.usedAt !== null && { usedAt: row.usedAt }),
      ...(row.claims !== null && {
        claims: row.claims as Record<string, unknown>,
      }),
    };
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    await this.prisma.$transaction([
      // Keeps the tables small: a family past its end can't be used any more, and its
      // tokens go with it (ON DELETE CASCADE). The time is TokenService's, not ours.
      this.prisma.refreshTokenFamily.deleteMany({
        where: { expiresAt: { lte: record.createdAt } },
      }),
      // The first token of a sign-in starts the family; later ones find it there.
      this.prisma.refreshTokenFamily.createMany({
        data: [
          {
            id: record.familyId,
            userId: record.userId,
            expiresAt: record.familyExpiresAt,
          },
        ],
        skipDuplicates: true,
      }),
      this.prisma.refreshToken.create({
        data: {
          id: record.id,
          familyId: record.familyId,
          createdAt: record.createdAt,
          expiresAt: record.expiresAt,
          usedAt: record.usedAt ?? null,
          claims: record.claims as Prisma.InputJsonObject | undefined,
        },
      }),
    ]);
  }

  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    // UPDATE … WHERE id = $1 AND used_at IS NULL: Postgres lets only one caller match.
    const { count } = await this.prisma.refreshToken.updateMany({
      where: { id, usedAt: null },
      data: { usedAt: at },
    });
    return count === 1;
  }

  /**
   * Not part of TokenService's contract: lets a refresh token be exchanged
   * again when its answer was most likely lost. That is, it was replaced less
   * than `graceMs` before `now`, no other token of its family was spent since,
   * and its successor is the family's one unspent token. The successor is
   * spent instead (whoever holds it is taken for a thief if they use it), and
   * the token is unspent again, for TokenService to rotate as usual.
   *
   * `false`, with nothing changed, otherwise: TokenService then sees a reuse.
   * A revoked or ended sign-in isn't checked here: TokenService refuses it next.
   */
  async reopenReplacedToken(
    id: string,
    now: Date,
    graceMs: number,
  ): Promise<boolean> {
    const token = await this.prisma.refreshToken.findUnique({
      where: { id },
      select: { familyId: true, usedAt: true },
    });
    const usedAt = token?.usedAt;
    if (!token || !usedAt || now.getTime() - usedAt.getTime() > graceMs) {
      return false;
    }
    const { familyId } = token;
    try {
      await this.prisma.$transaction(async (tx) => {
        const spentSince = await tx.refreshToken.count({
          where: { familyId, id: { not: id }, usedAt: { gte: usedAt } },
        });
        if (spentSince > 0) throw new NotReopened();
        const successor = await tx.refreshToken.updateMany({
          where: { familyId, usedAt: null },
          data: { usedAt: now },
        });
        if (successor.count !== 1) throw new NotReopened();
        // Matches only while the token is still spent as read: of two at once, one wins.
        const reopened = await tx.refreshToken.updateMany({
          where: { id, usedAt },
          data: { usedAt: null },
        });
        if (reopened.count !== 1) throw new NotReopened();
      });
      return true;
    } catch (error) {
      if (error instanceof NotReopened) return false;
      throw error;
    }
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    await this.prisma.refreshTokenFamily.updateMany({
      where: { id: familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const family = await this.prisma.refreshTokenFamily.findUnique({
      where: { id: familyId },
      select: { revokedAt: true },
    });
    return family?.revokedAt != null;
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    await this.prisma.refreshTokenFamily.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
