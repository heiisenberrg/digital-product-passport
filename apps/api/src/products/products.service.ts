import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../auth/authenticated-user.js';
import { isoDay, toDate } from '../common/dates.js';
import {
  BusinessRuleError,
  DuplicateError,
  NotFoundError,
} from '../common/errors/domain-errors.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateProductBody,
  ProductSummary,
  ProductView,
  UpdateProductBody,
} from './products.schemas.js';
import { fileUrl } from '../files/files.schemas.js';

const SUMMARY_FIELDS = {
  id: true,
  name: true,
  sku: true,
  serialNumber: true,
  status: true,
  updatedAt: true,
  category: { select: { id: true, name: true, deletedAt: true } },
  originCountry: { select: { code: true, name: true } },
  images: {
    where: { kind: 'COVER' },
    select: { fileId: true, altText: true },
    take: 1,
  },
} as const satisfies Prisma.ProductSelect;

const PRODUCT_FIELDS = {
  ...SUMMARY_FIELDS,
  description: true,
  productionDate: true,
  createdAt: true,
} as const satisfies Prisma.ProductSelect;

type SummaryRow = Prisma.ProductGetPayload<{ select: typeof SUMMARY_FIELDS }>;
type ProductRow = Prisma.ProductGetPayload<{ select: typeof PRODUCT_FIELDS }>;

/**
 * Products' general information: create, read, edit and delete. Everything is
 * scoped to the signed-in user's organization; another organization's product
 * is "not found". The SKU and serial number together identify a live product,
 * ignoring case. Deleting is a soft delete, which frees the pair again.
 */
@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(organizationId: string): Promise<ProductSummary[]> {
    const rows = await this.prisma.product.findMany({
      where: { organizationId, deletedAt: null },
      orderBy: [{ updatedAt: 'desc' }, { name: 'asc' }],
      select: SUMMARY_FIELDS,
    });
    return rows.map(toSummary);
  }

  async get(organizationId: string, id: string): Promise<ProductView> {
    return toView(await this.find(organizationId, id));
  }

  async create(user: AuthUser, body: CreateProductBody): Promise<ProductView> {
    const { organizationId } = user;
    const fields = {
      name: tidy(body.name),
      sku: body.sku,
      serialNumber: body.serialNumber,
      categoryId: body.categoryId,
      description: blankToNull(body.description),
      productionDate: toDate(body.productionDate ?? null),
      originCountryCode: body.originCountryCode ?? null,
    };
    await this.assertCategoryActive(organizationId, fields.categoryId);
    await this.assertCountryKnown(fields.originCountryCode);
    await this.assertIdentityFree(
      organizationId,
      fields.sku,
      fields.serialNumber,
    );

    try {
      const row = await this.prisma.product.create({
        data: {
          ...fields,
          organizationId,
          createdById: user.id,
          updatedById: user.id,
        },
        select: PRODUCT_FIELDS,
      });
      return toView(row);
    } catch (error) {
      throw identityTakenOr(error);
    }
  }

  /** Changes only what was sent. Sending what's already saved changes nothing. */
  async update(
    user: AuthUser,
    id: string,
    body: UpdateProductBody,
  ): Promise<ProductView> {
    const { organizationId } = user;
    const current = await this.find(organizationId, id);
    const changes = changedFields(current, body);
    if (Object.keys(changes).length === 0) return toView(current);

    // A product keeps an archived category, but can't be moved into one.
    if (changes.categoryId !== undefined) {
      await this.assertCategoryActive(organizationId, changes.categoryId);
    }
    if (changes.originCountryCode !== undefined) {
      await this.assertCountryKnown(changes.originCountryCode);
    }
    if (changes.sku !== undefined || changes.serialNumber !== undefined) {
      await this.assertIdentityFree(
        organizationId,
        changes.sku ?? current.sku,
        changes.serialNumber ?? current.serialNumber,
        id,
      );
    }

    try {
      const row = await this.prisma.product.update({
        where: { id },
        data: { ...changes, updatedById: user.id },
        select: PRODUCT_FIELDS,
      });
      return toView(row);
    } catch (error) {
      throw identityTakenOr(error);
    }
  }

  /**
   * Soft delete: the product disappears from the app, and its SKU and serial
   * number can be used again. (Publishing, a later slice, adds withdrawing the
   * product's passport to this, in the same transaction.)
   */
  async delete(user: AuthUser, id: string): Promise<void> {
    const { count } = await this.prisma.product.updateMany({
      where: { id, organizationId: user.organizationId, deletedAt: null },
      data: { deletedAt: new Date(), updatedById: user.id },
    });
    if (count === 0) throw new NotFoundError('Product');
  }

  /**
   * For a product's own lists and sections (materials, sustainability): a 404
   * unless the product is live in this organization.
   */
  async assertLive(organizationId: string, id: string): Promise<void> {
    const found = await this.prisma.product.count({
      where: { id, organizationId, deletedAt: null },
    });
    if (!found) throw new NotFoundError('Product');
  }

  private async find(organizationId: string, id: string): Promise<ProductRow> {
    const row = await this.prisma.product.findFirst({
      where: { id, organizationId, deletedAt: null },
      select: PRODUCT_FIELDS,
    });
    if (!row) throw new NotFoundError('Product');
    return row;
  }

  private async assertCategoryActive(
    organizationId: string,
    categoryId: string,
  ): Promise<void> {
    const category = await this.prisma.category.findFirst({
      where: { id: categoryId, organizationId },
      select: { deletedAt: true },
    });
    if (!category) throw fieldRule('categoryId', 'Choose a category.');
    if (category.deletedAt) {
      throw fieldRule(
        'categoryId',
        'This category is archived. Choose another one.',
      );
    }
  }

  private async assertCountryKnown(code: string | null): Promise<void> {
    if (code === null) return;
    const found = await this.prisma.country.count({ where: { code } });
    if (!found) {
      throw fieldRule('originCountryCode', 'Choose a country from the list.');
    }
  }

  /**
   * Case-insensitive, so "nvk-jkt-2041" can't sit next to "NVK-JKT-2041". The
   * database's unique index (case-sensitive) still catches exact duplicates
   * that race past.
   */
  private async assertIdentityFree(
    organizationId: string,
    sku: string,
    serialNumber: string,
    exceptId?: string,
  ): Promise<void> {
    const clash = await this.prisma.product.findFirst({
      where: {
        organizationId,
        deletedAt: null,
        sku: { equals: sku, mode: 'insensitive' },
        serialNumber: { equals: serialNumber, mode: 'insensitive' },
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
      select: { id: true },
    });
    if (clash) throw identityTaken();
  }
}

type Changes = Partial<{
  name: string;
  sku: string;
  serialNumber: string;
  categoryId: string;
  description: string | null;
  productionDate: Date | null;
  originCountryCode: string | null;
}>;

/** The fields of `body` whose (tidied) value differs from what's saved. */
function changedFields(current: ProductRow, body: UpdateProductBody): Changes {
  const changes: Changes = {};
  if (body.name !== undefined && tidy(body.name) !== current.name) {
    changes.name = tidy(body.name);
  }
  if (body.sku !== undefined && body.sku !== current.sku) {
    changes.sku = body.sku;
  }
  if (
    body.serialNumber !== undefined &&
    body.serialNumber !== current.serialNumber
  ) {
    changes.serialNumber = body.serialNumber;
  }
  if (
    body.categoryId !== undefined &&
    body.categoryId !== current.category.id
  ) {
    changes.categoryId = body.categoryId;
  }
  if (body.description !== undefined) {
    const description = blankToNull(body.description);
    if (description !== current.description) changes.description = description;
  }
  if (
    body.productionDate !== undefined &&
    body.productionDate !== isoDay(current.productionDate)
  ) {
    changes.productionDate = toDate(body.productionDate);
  }
  if (
    body.originCountryCode !== undefined &&
    body.originCountryCode !== (current.originCountry?.code ?? null)
  ) {
    changes.originCountryCode = body.originCountryCode;
  }
  return changes;
}

/** "  Arctic   Trail Jacket " → "Arctic Trail Jacket". */
function tidy(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

/** Blank text means "not set". */
function blankToNull(text: string | null | undefined): string | null {
  return text ? text : null;
}

/**
 * Records that a user edited the product (its updatedAt moves too), inside
 * the transaction that saved one of its sections. The products list sorts by
 * "last edited", and materials, figures, images and files are part of the product.
 */
export async function touchProduct(
  tx: Prisma.TransactionClient,
  productId: string,
  userId: string,
): Promise<void> {
  await tx.product.update({
    where: { id: productId },
    data: { updatedById: userId },
  });
}

function fieldRule(path: string, message: string): BusinessRuleError {
  return new BusinessRuleError(message, [{ path, message }]);
}

function identityTaken(): DuplicateError {
  const message = 'Another product already uses this SKU and serial number.';
  return new DuplicateError(message, [
    { path: 'sku', message },
    { path: 'serialNumber', message },
  ]);
}

function identityTakenOr(error: unknown): unknown {
  const duplicate =
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002';
  return duplicate ? identityTaken() : error;
}

function toSummary(row: SummaryRow): ProductSummary {
  const [cover] = row.images;
  return {
    id: row.id,
    name: row.name,
    sku: row.sku,
    serialNumber: row.serialNumber,
    status: row.status,
    category: {
      id: row.category.id,
      name: row.category.name,
      archived: row.category.deletedAt !== null,
    },
    originCountry: row.originCountry,
    coverImage: cover
      ? { url: fileUrl(cover.fileId), altText: cover.altText }
      : null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toView(row: ProductRow): ProductView {
  return {
    ...toSummary(row),
    description: row.description,
    productionDate: isoDay(row.productionDate),
    createdAt: row.createdAt.toISOString(),
  };
}
