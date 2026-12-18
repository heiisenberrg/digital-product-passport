import { Injectable } from '@nestjs/common';
import { NotFoundError } from '../common/errors/domain-errors.js';
import { pageMeta, pageOffset, type PageQuery } from '../common/pagination.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { FieldChange } from './audit-changes.js';
import type { AuditDetails } from './audit-log.js';
import {
  AUDIT_ACTION_TYPES,
  type AuditLogPage,
  type AuditLogQuery,
  type ProductHistory,
  type ProductHistoryEntry,
  type ProductHistoryQuery,
} from './audit.schemas.js';

const ENTRY_FIELDS = {
  id: true,
  action: true,
  entityType: true,
  entityId: true,
  entityName: true,
  details: true,
  changes: true,
  requestId: true,
  ipAddress: true,
  createdAt: true,
  actor: { select: { id: true, name: true } },
} as const satisfies Prisma.AuditLogSelect;

type EntryRow = Prisma.AuditLogGetPayload<{ select: typeof ENTRY_FIELDS }>;

/** Newest first; entries of one moment in a steady order. */
const NEWEST_FIRST = [
  { createdAt: 'desc' },
  { id: 'desc' },
] as const satisfies Prisma.AuditLogOrderByWithRelationInput[];

/**
 * Reads the audit log: the organization's, for administrators, and one
 * product's history, for anyone who can edit the product. Entries are written
 * by the services that make the changes (recordChange in audit-log.ts).
 */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * One page of the log, filtered by who, what kind of change and which days;
   * without sign-ins when only changes are wanted.
   */
  async log(
    organizationId: string,
    query: AuditLogQuery,
  ): Promise<AuditLogPage> {
    const timeZone = await this.timeZone(organizationId);
    const createdAt = await this.days(timeZone, query.from, query.to);
    const where: Prisma.AuditLogWhereInput = {
      organizationId,
      ...(query.userId && { actorId: query.userId }),
      ...(query.type && {
        action: { in: [...AUDIT_ACTION_TYPES[query.type]] },
      }),
      ...(query.changesOnly && { NOT: { action: 'SIGNED_IN' } }),
      ...(createdAt && { createdAt }),
    };
    const [rows, total] = await this.page(where, query);
    const deleted = await this.deletedProducts(organizationId, rows);
    return {
      data: rows.map((row) => ({
        ...toEntry(row, deleted.has(row.entityId)),
        ipAddress: row.ipAddress,
      })),
      meta: pageMeta(query, total),
      timeZone,
    };
  }

  /**
   * A live product's changes: its general information, sections and passport.
   * 404 for a deleted product, as for its other pages.
   */
  async productHistory(
    organizationId: string,
    productId: string,
    query: ProductHistoryQuery,
  ): Promise<ProductHistory> {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, organizationId, deletedAt: null },
      select: { organization: { select: { timezone: true } } },
    });
    if (!product) throw new NotFoundError('Product');
    const [rows, total] = await this.page(
      { organizationId, entityType: 'PRODUCT', entityId: productId },
      query,
    );
    return {
      data: rows.map((row) => toEntry(row, false)),
      meta: pageMeta(query, total),
      timeZone: product.organization.timezone,
    };
  }

  private page(
    where: Prisma.AuditLogWhereInput,
    query: PageQuery,
  ): Promise<[EntryRow[], number]> {
    return Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: [...NEWEST_FIRST],
        skip: pageOffset(query),
        take: query.pageSize,
        select: ENTRY_FIELDS,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
  }

  private async timeZone(organizationId: string): Promise<string> {
    const { timezone } = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { timezone: true },
    });
    return timezone;
  }

  /**
   * From the start of `from` to the end of `to`, both where the organization
   * is: local midnights, computed by Postgres so daylight saving is right.
   */
  private async days(
    timeZone: string,
    from: string | undefined,
    to: string | undefined,
  ): Promise<Prisma.DateTimeFilter | null> {
    if (!from && !to) return null;
    const [row] = await this.prisma.$queryRaw<
      { starts: Date | null; ends: Date | null }[]
    >`
      SELECT (${from ?? null}::date)::timestamp AT TIME ZONE ${timeZone}::text AS starts,
             (${to ?? null}::date + 1)::timestamp AT TIME ZONE ${timeZone}::text AS ends`;
    return {
      ...(row?.starts && { gte: row.starts }),
      ...(row?.ends && { lt: row.ends }),
    };
  }

  /** Which of the page's products are deleted now, so their links can say so. */
  private async deletedProducts(
    organizationId: string,
    rows: EntryRow[],
  ): Promise<Set<string>> {
    const ids = [
      ...new Set(
        rows
          .filter((row) => row.entityType === 'PRODUCT')
          .map((row) => row.entityId),
      ),
    ];
    if (ids.length === 0) return new Set();
    const deleted = await this.prisma.product.findMany({
      where: { id: { in: ids }, organizationId, deletedAt: { not: null } },
      select: { id: true },
    });
    return new Set(deleted.map((product) => product.id));
  }
}

function toEntry(row: EntryRow, deleted: boolean): ProductHistoryEntry {
  return {
    id: row.id,
    at: row.createdAt.toISOString(),
    actor: row.actor,
    action: row.action,
    entity: {
      type: row.entityType.toLowerCase() as ProductHistoryEntry['entity']['type'],
      id: row.entityId,
      name: row.entityName,
      deleted,
    },
    details: toDetails(row.details),
    changes: row.changes as unknown as FieldChange[],
    requestId: row.requestId,
  };
}

/** Only the details the API documents, whatever else a row may hold. */
function toDetails(value: Prisma.JsonValue): AuditDetails {
  const details = (value ?? {}) as AuditDetails;
  return {
    ...(typeof details.name === 'string' && { name: details.name }),
    ...(typeof details.version === 'number' && { version: details.version }),
    ...(details.image && { image: details.image }),
    ...(details.role && { role: details.role }),
  };
}
