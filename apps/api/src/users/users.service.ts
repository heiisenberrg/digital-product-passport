import { Injectable } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import type { AuthUser } from '../auth/authenticated-user.js';
import {
  DuplicateError,
  NotFoundError,
} from '../common/errors/domain-errors.js';
import { escapeLike, searchTerms } from '../common/search.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { changesOf, valuesOf } from '../audit/audit-changes.js';
import { recordChange, roleName } from '../audit/audit-log.js';
import { userChangeError } from './user-rules.js';
import type {
  CreateUserBody,
  UpdateUserBody,
  UserView,
} from './users.schemas.js';

const USER_FIELDS = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
} as const satisfies Prisma.UserSelect;

type UserRow = Prisma.UserGetPayload<{ select: typeof USER_FIELDS }>;

/**
 * The organization's users, as administrators manage them. Users are never
 * deleted, only deactivated, so their name stays on what they made.
 */
@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  /**
   * Everyone in the organization, or those whose name or email has every word
   * of q. A search with no letters or digits ("&", "@") is matched as typed,
   * as the products list does, not read as no search.
   */
  async list(organizationId: string, q?: string): Promise<UserView[]> {
    const words = q ? searchTerms(q) : [];
    const terms = q && words.length === 0 ? [escapeLike(q)] : words;
    const rows = await this.prisma.user.findMany({
      where: {
        organizationId,
        AND: terms.map((word) => ({
          OR: [
            { name: { contains: word, mode: 'insensitive' as const } },
            { email: { contains: word, mode: 'insensitive' as const } },
          ],
        })),
      },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }, { id: 'asc' }],
      select: USER_FIELDS,
    });
    return rows.map(toView);
  }

  async create(actor: AuthUser, body: CreateUserBody): Promise<UserView> {
    const passwordHash = await this.passwords.hash(body.password);
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            organizationId: actor.organizationId,
            name: body.name,
            email: body.email,
            role: body.role,
            mustChangePassword: true,
            passwordHash,
          },
          select: USER_FIELDS,
        });
        await recordChange(tx, actor, {
          action: 'USER_CREATED',
          entity: userEntity(created),
          details: { role: created.role },
          changes: valuesOf(
            [
              ['email', created.email],
              ['role', roleName(created.role)],
            ],
            'added',
          ),
        });
        return created;
      });
      return toView(row);
    } catch (error) {
      throw emailTakenOr(error);
    }
  }

  /**
   * Role, active state and a new password. Deactivating someone or resetting
   * their password ends their sessions; their access tokens stop working at
   * once, as every request checks the user is still active and that the token
   * is from their current password (passwordVersion).
   */
  async update(
    actor: AuthUser,
    userId: string,
    body: UpdateUserBody,
  ): Promise<UserView> {
    // Hashing takes about 100 ms: done before the transaction, not under its locks.
    const passwordHash =
      body.password === undefined
        ? undefined
        : await this.passwords.hash(body.password);
    const row = await this.prisma.$transaction(async (tx) => {
      // Locks the organization's active administrators until this commits: two
      // administrators demoting each other at once can't leave none.
      const admins = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM users
        WHERE organization_id = ${actor.organizationId}::uuid
          AND role = 'ADMIN' AND is_active
        FOR UPDATE`;
      const target = await tx.user.findFirst({
        where: { id: userId, organizationId: actor.organizationId },
        select: USER_FIELDS,
      });
      if (!target) throw new NotFoundError('User');
      const error = userChangeError(actor.id, target, body, admins.length);
      if (error) throw error;
      const updated = await tx.user.update({
        where: { id: userId },
        data: {
          role: body.role,
          isActive: body.isActive,
          ...(passwordHash !== undefined && {
            passwordHash,
            passwordVersion: { increment: 1 },
          }),
        },
        select: USER_FIELDS,
      });
      const changes = changesOf([
        ['role', roleName(target.role), roleName(updated.role)],
        ['status', status(target.isActive), status(updated.isActive)],
        // Never the password itself, only that it was set.
        [
          'password',
          null,
          passwordHash === undefined ? null : 'new password set',
        ],
      ]);
      if (changes.length > 0) {
        await recordChange(tx, actor, {
          action: 'USER_UPDATED',
          entity: userEntity(updated),
          changes,
        });
      }
      return updated;
    });
    if (body.isActive === false || passwordHash !== undefined) {
      await this.tokens.revokeAll(userId);
    }
    return toView(row);
  }
}

function userEntity(row: UserRow) {
  return { type: 'USER' as const, id: row.id, name: row.name };
}

function status(isActive: boolean): string {
  return isActive ? 'active' : 'deactivated';
}

function toView(row: UserRow): UserView {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    isActive: row.isActive,
    lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

function emailTakenOr(error: unknown): unknown {
  const duplicate =
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002';
  if (!duplicate) return error;
  const message = 'A user with this email address already exists.';
  return new DuplicateError(message, [{ path: 'email', message }]);
}
