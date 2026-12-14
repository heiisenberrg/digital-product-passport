import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type RefreshTokenRecord,
  type RefreshTokenStore,
} from '@nestjs/authentication';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * Where TokenService keeps refresh tokens: Postgres, so sign-ins survive a restart
 * and work across API instances. Rows hold a SHA-256 of each token, never the token.
 *
 * The contract (checked by test/refresh-token-store.e2e-spec.ts):
 * - a token is spent once: `markRefreshTokenUsed()` is one conditional UPDATE, so of two
 *   concurrent refreshes exactly one wins and the other is seen as a stolen token;
 * - revoking a family covers tokens saved after it: the flag lives on the family row.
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
