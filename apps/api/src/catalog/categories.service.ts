import { Injectable } from '@nestjs/common';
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

  async create(organizationId: string, name: string): Promise<CategoryView> {
    const clean = tidy(name);
    await this.assertNameFree(organizationId, clean);
    try {
      const row = await this.prisma.category.create({
        data: { organizationId, name: clean },
        select: CATEGORY_FIELDS,
      });
      return toView(row);
    } catch (error) {
      throw nameTakenOr(error, clean);
    }
  }

  async rename(
    organizationId: string,
    id: string,
    name: string,
  ): Promise<CategoryView> {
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
      const row = await this.prisma.category.update({
        where: { id },
        data: { name: clean },
        select: CATEGORY_FIELDS,
      });
      return toView(row);
    } catch (error) {
      throw nameTakenOr(error, clean);
    }
  }

  /** Archives the category. Archiving one that is already archived changes nothing. */
  async archive(organizationId: string, id: string): Promise<void> {
    const { count } = await this.prisma.category.updateMany({
      where: { id, organizationId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (count === 1) return;

    const exists = await this.prisma.category.count({
      where: { id, organizationId },
    });
    if (!exists) throw new NotFoundError('Category');
  }

  /**
   * Case-insensitive, so "footwear" can't sit next to "Footwear". The database's
   * unique index (case-sensitive) still catches exact duplicates that race past.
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

function toView(row: CategoryRow): CategoryView {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.createdAt.toISOString(),
    productCount: row._count.products,
    archivedAt: row.deletedAt?.toISOString() ?? null,
  };
}
