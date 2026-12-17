import { Injectable } from '@nestjs/common';
import { changesOf } from '../audit/audit-changes.js';
import { recordChange } from '../audit/audit-log.js';
import type { AuthUser } from '../auth/authenticated-user.js';
import {
  ConflictError,
  DuplicateError,
  NotFoundError,
} from '../common/errors/domain-errors.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CategoryView } from './catalog.schemas.js';

const CATEGORY_FIELDS = {
  id: true,
  name: true,
  createdAt: true,
  deletedAt: true,
  _count: { select: { products: { where: { deletedAt: null } } } },
} as const satisfies Prisma.CategorySelect;

type CategoryRow = Prisma.CategoryGetPayload<{
  select: typeof CATEGORY_FIELDS;
}>;

/**
 * An organization's product categories. Names are unique among its active
 * categories, ignoring case; archiving frees the name. Nothing is deleted:
 * products that use an archived category keep it.
 */
@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(organizationId: string): Promise<CategoryView[]> {
    const rows = await this.prisma.category.findMany({
      where: { organizationId },
      orderBy: [{ createdAt: 'asc' }, { name: 'asc' }],
      select: CATEGORY_FIELDS,
    });
    const active = rows.filter((row) => row.deletedAt === null);
    const archived = rows
      .filter((row) => row.deletedAt !== null)
      .sort((a, b) => b.deletedAt!.getTime() - a.deletedAt!.getTime());
    return [...active, ...archived].map(toView);
  }

  async create(user: AuthUser, name: string): Promise<CategoryView> {
    const { organizationId } = user;
    const clean = tidy(name);
    await this.assertNameFree(organizationId, clean);
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.category.create({
          data: { organizationId, name: clean },
          select: CATEGORY_FIELDS,
        });
        await recordChange(tx, user, {
          action: 'CATEGORY_CREATED',
          entity: categoryEntity(created),
        });
        return created;
      });
      return toView(row);
    } catch (error) {
      throw nameTakenOr(error, clean);
    }
  }

  async rename(
    user: AuthUser,
    id: string,
    name: string,
  ): Promise<CategoryView> {
    const { organizationId } = user;
    const clean = tidy(name);
    const current = await this.prisma.category.findFirst({
      where: { id, organizationId },
      select: CATEGORY_FIELDS,
    });
    if (!current) throw new NotFoundError('Category');
    if (current.deletedAt) {
      throw new ConflictError('Archived categories can’t be renamed.');
    }
    if (current.name === clean) return toView(current);

    await this.assertNameFree(organizationId, clean, id);
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const renamed = await tx.category.update({
          where: { id },
          data: { name: clean },
          select: CATEGORY_FIELDS,
        });
        await recordChange(tx, user, {
          action: 'CATEGORY_RENAMED',
          entity: categoryEntity(renamed),
          changes: changesOf([['name', current.name, renamed.name]]),
        });
        return renamed;
      });
      return toView(row);
    } catch (error) {
      throw nameTakenOr(error, clean);
    }
  }

  /** Archives the category. Archiving one that is already archived changes nothing. */
  async archive(user: AuthUser, id: string): Promise<void> {
    const { organizationId } = user;
    const archived = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.category.updateMany({
        where: { id, organizationId, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      if (count === 0) return false;
      const row = await tx.category.findUniqueOrThrow({
        where: { id },
        select: { id: true, name: true },
      });
      await recordChange(tx, user, {
        action: 'CATEGORY_ARCHIVED',
        entity: categoryEntity(row),
      });
      return true;
    });
    if (archived) return;

    const exists = await this.prisma.category.count({
      where: { id, organizationId },
    });
    if (!exists) throw new NotFoundError('Category');
  }

  /**
   * Case-insensitive, so "footwear" can't sit next to "Footwear". Two requests at
   * once can both pass it; then the database's unique index on lower(name) (the
   * database_guards migration) refuses the second, which becomes the same 409.
   */
  private async assertNameFree(
    organizationId: string,
    name: string,
    exceptId?: string,
  ): Promise<void> {
    const clash = await this.prisma.category.findFirst({
      where: {
        organizationId,
        deletedAt: null,
        name: { equals: name, mode: 'insensitive' },
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
      select: { name: true },
    });
    if (clash) throw nameTaken(clash.name);
  }
}

/** "  Camp   Kitchen " → "Camp Kitchen". */
function tidy(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

function nameTaken(name: string): DuplicateError {
  const message = `A category named “${name}” already exists.`;
  return new DuplicateError(message, [{ path: 'name', message }]);
}

function nameTakenOr(error: unknown, name: string): unknown {
  const duplicate =
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002';
  return duplicate ? nameTaken(name) : error;
}

function categoryEntity(row: { id: string; name: string }) {
  return { type: 'CATEGORY' as const, id: row.id, name: row.name };
}

function toView(row: CategoryRow): CategoryView {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.createdAt.toISOString(),
    productCount: row._count.products,
    archivedAt: row.deletedAt?.toISOString() ?? null,
  };
}
