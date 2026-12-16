import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { pageMeta, pageOffset } from '../common/pagination.js';
import { containsPattern } from '../common/search.js';
import type { Env } from '../config/env.schema.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { productSearchSql } from '../products/product-search.js';
import {
  PASSPORT_BRIEF_FIELDS,
  toPassportBrief,
} from '../products/products.service.js';
import type {
  PassportList,
  PassportListItem,
  PassportListQuery,
} from './passports.schemas.js';

/** The back office's view of passports: the Passports page. */
@Injectable()
export class PassportsService {
  private readonly publicBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.publicBaseUrl = config.get('PUBLIC_BASE_URL', { infer: true });
  }

  /**
   * One page of the organization's passports, withdrawn ones included: active
   * first (the enum's order), then the most recently published first. A search
   * matches the product as GET /products does, or text in the passport ID.
   */
  async list(
    organizationId: string,
    query: PassportListQuery,
  ): Promise<PassportList> {
    const conditions = [
      Prisma.sql`ps.organization_id = ${organizationId}::uuid`,
    ];
    if (query.status) {
      conditions.push(Prisma.sql`ps.status = ${query.status}::passport_status`);
    }
    if (query.q) {
      const product = productSearchSql(query.q);
      conditions.push(
        Prisma.sql`(${product.matches} OR ps.public_id::text ILIKE ${containsPattern(query.q)})`,
      );
    }
    const where = Prisma.join(conditions, ' AND ');
    // Every passport has a current version, outside the transaction creating it.
    const from = Prisma.sql`passports ps
      JOIN products p ON p.id = ps.product_id
      JOIN passport_versions pv ON pv.id = ps.current_version_id`;
    const [page, matching, statuses] = await Promise.all([
      this.prisma.$queryRaw<{ id: string }[]>`
        SELECT ps.id FROM ${from}
        WHERE ${where}
        ORDER BY ps.status ASC, pv.published_at DESC, ps.public_id
        LIMIT ${query.pageSize}::int OFFSET ${pageOffset(query)}::int`,
      this.prisma.$queryRaw<{ total: bigint }[]>`
        SELECT count(*) AS total FROM ${from} WHERE ${where}`,
      this.prisma.passport.groupBy({
        by: ['status'],
        where: { organizationId },
        _count: { _all: true },
      }),
    ]);

    const ids = page.map((row) => row.id);
    const rows =
      ids.length > 0
        ? await this.prisma.passport.findMany({
            where: { id: { in: ids } },
            select: LIST_ITEM_FIELDS,
          })
        : [];
    const byId = new Map(rows.map((row) => [row.id, row]));
    const data = ids.flatMap((id) => {
      const row = byId.get(id);
      const item = row ? this.toListItem(row) : null;
      return item ? [item] : [];
    });

    const countOf = (status: PassportListItem['status']) =>
      statuses.find((row) => row.status === status)?._count._all ?? 0;
    const active = countOf('ACTIVE');
    const withdrawn = countOf('WITHDRAWN');
    return {
      data,
      meta: pageMeta(query, Number(matching[0]?.total ?? 0)),
      counts: { all: active + withdrawn, active, withdrawn },
    };
  }

  private toListItem(row: ListItemRow): PassportListItem | null {
    const brief = toPassportBrief(row, this.publicBaseUrl);
    if (!brief) return null;
    const { withdrawnAt, withdrawalReason } = row;
    return {
      ...brief,
      withdrawal:
        withdrawnAt && withdrawalReason
          ? { reason: withdrawalReason, at: withdrawnAt.toISOString() }
          : null,
      product: {
        ...row.product,
        deletedAt: row.product.deletedAt?.toISOString() ?? null,
      },
      views: row._count.scanEvents,
    };
  }
}

const LIST_ITEM_FIELDS = {
  id: true,
  ...PASSPORT_BRIEF_FIELDS,
  withdrawnAt: true,
  withdrawalReason: true,
  product: { select: { id: true, name: true, sku: true, deletedAt: true } },
  _count: { select: { scanEvents: true } },
} as const satisfies Prisma.PassportSelect;

type ListItemRow = Prisma.PassportGetPayload<{
  select: typeof LIST_ITEM_FIELDS;
}>;
