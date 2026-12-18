import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AuthUser } from '../auth/authenticated-user.js';
import { isoDay, toDate } from '../common/dates.js';
import {
  BusinessRuleError,
  ConflictError,
  DuplicateError,
  NotFoundError,
} from '../common/errors/domain-errors.js';
import { pageMeta, pageOffset } from '../common/pagination.js';
import type { Env } from '../config/env.schema.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { productListSql } from './product-search.js';
import type {
  CreateProductBody,
  PassportBrief,
  ProductList,
  ProductListQuery,
  ProductSummary,
  ProductView,
  UpdateProductBody,
} from './products.schemas.js';
import { fileUrl } from '../files/files.schemas.js';
import { productsWithPendingChanges } from '../passports/pending-changes.js';
import { changesOf, day } from '../audit/audit-changes.js';
import { type AuditEntry, recordChange } from '../audit/audit-log.js';

/** The passport columns a PassportBrief needs, for Prisma selects. */
export const PASSPORT_BRIEF_FIELDS = {
  publicId: true,
  status: true,
  firstPublishedAt: true,
  withdrawnAt: true,
  currentVersion: { select: { version: true, publishedAt: true } },
} as const satisfies Prisma.PassportSelect;

type PassportBriefRow = Prisma.PassportGetPayload<{
  select: typeof PASSPORT_BRIEF_FIELDS;
}>;

/** The public page of a passport: what its link and QR code lead to. */
export function passportUrl(publicBaseUrl: string, publicId: string): string {
  return `${publicBaseUrl}/passport/${publicId}`;
}

export function toPassportBrief(
  row: PassportBriefRow,
  publicBaseUrl: string,
): PassportBrief | null {
  // A passport row exists only with a version (both are made in one transaction).
  if (!row.currentVersion) return null;
  return {
    publicId: row.publicId,
    url: passportUrl(publicBaseUrl, row.publicId),
    status: row.status,
    version: row.currentVersion.version,
    firstPublishedAt: row.firstPublishedAt.toISOString(),
    publishedAt: row.currentVersion.publishedAt.toISOString(),
    withdrawnAt: row.withdrawnAt?.toISOString() ?? null,
  };
}

const SUMMARY_FIELDS = {
  id: true,
  name: true,
  sku: true,
  serialNumber: true,
  status: true,
  updatedAt: true,
  deletedAt: true,
  category: { select: { id: true, name: true, deletedAt: true } },
  originCountry: { select: { code: true, name: true } },
  images: {
    where: { kind: 'COVER' },
    select: { fileId: true, altText: true },
    take: 1,
  },
  passport: {
    select: {
      ...PASSPORT_BRIEF_FIELDS,
      _count: { select: { scanEvents: true } },
    },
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
 * Products' general information: create, read, edit, delete and restore.
 * Everything is scoped to the signed-in user's organization; another
 * organization's product is "not found". The SKU and serial number together
 * identify a live product, ignoring case. Deleting is a soft delete, which frees
 * the pair again; restoring takes it back, if no live product took it meanwhile.
 */
@Injectable()
export class ProductsService {
  private readonly publicBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.publicBaseUrl = config.get('PUBLIC_BASE_URL', { infer: true });
  }

  /**
   * One page of the organization's live products (or, with deleted=only, its
   * deleted ones), searched, filtered and sorted (see product-search.ts), with
   * how many match and the whole catalogue's counts. The page's ids come from
   * SQL; Prisma then loads those products' summaries.
   */
  async list(
    organizationId: string,
    query: ProductListQuery,
  ): Promise<ProductList> {
    const { where, joins, orderBy } = productListSql(organizationId, query);
    // Counting changes pending reads every edited product's draft: only for
    // the live list that shows the count, not the deleted ones or a list that skips it.
    const countPending =
      query.deleted !== 'only' && query.pendingCount !== 'skip';
    const [page, matching, statuses, deleted, pending] = await Promise.all([
      this.prisma.$queryRaw<{ id: string }[]>`
        SELECT p.id FROM products p ${joins}
        WHERE ${where}
        ORDER BY ${orderBy}
        LIMIT ${query.pageSize}::int OFFSET ${pageOffset(query)}::int`,
      this.prisma.$queryRaw<{ total: bigint }[]>`
        SELECT count(*) AS total FROM products p WHERE ${where}`,
      this.prisma.product.groupBy({
        by: ['status'],
        where: { organizationId, deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.product.count({
        where: { organizationId, deletedAt: { not: null } },
      }),
      countPending
        ? productsWithPendingChanges(this.prisma, organizationId)
        : null,
    ]);

    const ids = page.map((row) => row.id);
    const [rows, pendingOnPage] = await Promise.all([
      ids.length > 0
        ? this.prisma.product.findMany({
            where: { id: { in: ids } },
            select: SUMMARY_FIELDS,
          })
        : [],
      // Without the count, each product on the page still says whether it has some.
      pending ?? productsWithPendingChanges(this.prisma, organizationId, ids),
    ]);
    const byId = new Map(rows.map((row) => [row.id, row]));
    const data = ids.flatMap((id) => {
      const row = byId.get(id);
      return row
        ? [toSummary(row, this.publicBaseUrl, pendingOnPage.has(row.id))]
        : [];
    });

    const countOf = (status: ProductSummary['status']) =>
      statuses.find((row) => row.status === status)?._count._all ?? 0;
    const published = countOf('PUBLISHED');
    const draft = countOf('DRAFT');
    return {
      data,
      meta: pageMeta(query, Number(matching[0]?.total ?? 0)),
      counts: {
        all: published + draft,
        published,
        draft,
        ...(pending && { changesPending: pending.size }),
        deleted,
      },
    };
  }

  async get(organizationId: string, id: string): Promise<ProductView> {
    return this.view(organizationId, await this.find(organizationId, id));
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
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.product.create({
          data: {
            ...fields,
            organizationId,
            createdById: user.id,
            updatedById: user.id,
          },
          select: PRODUCT_FIELDS,
        });
        await recordChange(tx, user, {
          action: 'PRODUCT_CREATED',
          entity: productEntity(created.id, created.name),
        });
        return created;
      });
      // Never published yet: nothing can be pending.
      return toView(row, this.publicBaseUrl, false);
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
    if (Object.keys(changes).length === 0) {
      return this.view(organizationId, current);
    }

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

    const row = await this.prisma
      .$transaction(async (tx) => {
        const updated = await tx.product.update({
          where: { id },
          data: { ...changes, updatedById: user.id },
          select: PRODUCT_FIELDS,
        });
        await recordChange(tx, user, {
          action: 'PRODUCT_UPDATED',
          entity: productEntity(id, updated.name),
          changes: generalChanges(current, updated),
        });
        return updated;
      })
      .catch((error: unknown) => {
        throw identityTakenOr(error);
      });
    return this.view(organizationId, row);
  }

  /**
   * Soft delete: the product disappears from the app, and its SKU and serial
   * number can be used again. Its passport, if it has one, is withdrawn in the
   * same transaction: its link then says the product was withdrawn.
   */
  async delete(user: AuthUser, id: string): Promise<void> {
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      // In SQL, so updated_at and updated_by stay as the last edit left them:
      // a delete isn't an edit, and "Last saved … by" reads them (Prisma
      // would stamp updatedAt). The audit log records who deleted it.
      const count = await tx.$executeRaw`
        UPDATE products SET deleted_at = ${now}
        WHERE id = ${id}::uuid
          AND organization_id = ${user.organizationId}::uuid
          AND deleted_at IS NULL`;
      if (count === 0) throw new NotFoundError('Product');
      await tx.passport.updateMany({
        where: { productId: id, status: 'ACTIVE' },
        data: {
          status: 'WITHDRAWN',
          withdrawnAt: now,
          withdrawalReason: 'PRODUCT_DELETED',
        },
      });
      const { name } = await tx.product.findUniqueOrThrow({
        where: { id },
        select: { name: true },
      });
      await recordChange(tx, user, {
        action: 'PRODUCT_DELETED',
        entity: productEntity(id, name),
      });
    });
  }

  /**
   * Undoes a delete: the product is back as it was, and a passport its delete
   * withdrew is active again, with the same ID, QR code and version. A passport
   * that was unpublished before the delete stays withdrawn. 409 when the product
   * isn't deleted, or when a live product now has its SKU and serial number.
   */
  async restore(user: AuthUser, id: string): Promise<ProductView> {
    const { organizationId } = user;
    const product = await this.prisma.product.findFirst({
      where: { id, organizationId },
      select: { name: true, sku: true, serialNumber: true, deletedAt: true },
    });
    if (!product) throw new NotFoundError('Product');
    if (!product.deletedAt) throw notDeleted();
    if (
      await this.identityTaken(
        organizationId,
        product.sku,
        product.serialNumber,
      )
    ) {
      throw restoreBlocked();
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        // In SQL, as delete() does: a restore isn't an edit either.
        const count = await tx.$executeRaw`
          UPDATE products SET deleted_at = NULL
          WHERE id = ${id}::uuid
            AND organization_id = ${organizationId}::uuid
            AND deleted_at IS NOT NULL`;
        // Another request restored it first.
        if (count === 0) throw notDeleted();
        await tx.passport.updateMany({
          where: { productId: id, withdrawalReason: 'PRODUCT_DELETED' },
          data: { status: 'ACTIVE', withdrawnAt: null, withdrawalReason: null },
        });
        await recordChange(tx, user, {
          action: 'PRODUCT_RESTORED',
          entity: productEntity(id, product.name),
        });
      });
    } catch (error) {
      // The unique index (ignoring case) catches a pair taken in the meantime.
      throw isDuplicate(error) ? restoreBlocked() : error;
    }
    return this.get(organizationId, id);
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

  private async view(
    organizationId: string,
    row: ProductRow,
  ): Promise<ProductView> {
    const pending = await productsWithPendingChanges(
      this.prisma,
      organizationId,
      [row.id],
    );
    return toView(row, this.publicBaseUrl, pending.has(row.id));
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
   * Case-insensitive, so "nvk-jkt-2041" can't sit next to "NVK-JKT-2041". Two
   * requests at once can both pass it; then the database's unique index on
   * lower(sku), lower(serial_number) (the database_guards migration) refuses the
   * second, which becomes the same 409.
   */
  private async assertIdentityFree(
    organizationId: string,
    sku: string,
    serialNumber: string,
    exceptId?: string,
  ): Promise<void> {
    if (await this.identityTaken(organizationId, sku, serialNumber, exceptId)) {
      throw identityTaken();
    }
  }

  /** Whether a live product (other than `exceptId`) has this SKU and serial number, ignoring case. */
  private async identityTaken(
    organizationId: string,
    sku: string,
    serialNumber: string,
    exceptId?: string,
  ): Promise<boolean> {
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
    return clash !== null;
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

/** General information as "Changed fields" lists it. */
function generalChanges(before: ProductRow, after: ProductRow) {
  return changesOf([
    ['name', before.name, after.name],
    ['SKU', before.sku, after.sku],
    ['serial number', before.serialNumber, after.serialNumber],
    ['category', before.category.name, after.category.name],
    ['description', before.description, after.description],
    [
      'production date',
      day(isoDay(before.productionDate)),
      day(isoDay(after.productionDate)),
    ],
    [
      'origin country',
      before.originCountry?.name ?? null,
      after.originCountry?.name ?? null,
    ],
  ]);
}

/** An audit entry's entity for a product. */
export function productEntity(id: string, name: string): AuditEntry['entity'] {
  return { type: 'PRODUCT', id, name };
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
 * Records that a user edited one of the product's sections, inside the
 * transaction that saved it: the product's updatedAt moves (the products list
 * sorts by "last edited", and materials, figures, images and files are part of
 * the product), and the audit log gets the entry.
 */
export async function productEdited(
  tx: Prisma.TransactionClient,
  user: AuthUser,
  productId: string,
  entry: Omit<AuditEntry, 'entity'>,
): Promise<void> {
  const { name } = await tx.product.update({
    where: { id: productId },
    data: { updatedById: user.id },
    select: { name: true },
  });
  await recordChange(tx, user, {
    ...entry,
    entity: productEntity(productId, name),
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

function isDuplicate(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

function identityTakenOr(error: unknown): unknown {
  return isDuplicate(error) ? identityTaken() : error;
}

function notDeleted(): ConflictError {
  return new ConflictError('This product isn’t deleted.');
}

/** Restoring would give two live products the same SKU and serial number. */
function restoreBlocked(): DuplicateError {
  return new DuplicateError(
    'Another product now uses this SKU and serial number. Change that product first.',
  );
}

function toSummary(
  row: SummaryRow,
  publicBaseUrl: string,
  changesPending: boolean,
): ProductSummary {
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
    passport: row.passport
      ? toPassportBrief(row.passport, publicBaseUrl)
      : null,
    views: row.passport?._count.scanEvents ?? 0,
    changesPending,
    updatedAt: row.updatedAt.toISOString(),
    deletedAt: row.deletedAt?.toISOString() ?? null,
  };
}

function toView(
  row: ProductRow,
  publicBaseUrl: string,
  changesPending: boolean,
): ProductView {
  return {
    ...toSummary(row, publicBaseUrl, changesPending),
    description: row.description,
    productionDate: isoDay(row.productionDate),
    createdAt: row.createdAt.toISOString(),
  };
}
