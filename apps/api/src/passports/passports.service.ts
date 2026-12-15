import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  PASSPORT_BRIEF_FIELDS,
  toPassportBrief,
} from '../products/products.service.js';
import type { PassportListItem } from './passports.schemas.js';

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
   * Every passport of the organization, withdrawn ones included: active
   * first (the enum's order), then the most recently published first.
   */
  async list(organizationId: string): Promise<PassportListItem[]> {
    const rows = await this.prisma.passport.findMany({
      where: { organizationId },
      orderBy: [
        { status: 'asc' },
        { currentVersion: { publishedAt: 'desc' } },
        { publicId: 'asc' },
      ],
      select: {
        ...PASSPORT_BRIEF_FIELDS,
        withdrawnAt: true,
        withdrawalReason: true,
        product: { select: { id: true, name: true, sku: true } },
        _count: { select: { scanEvents: true } },
      },
    });
    return rows.flatMap((row) => {
      const brief = toPassportBrief(row, this.publicBaseUrl);
      if (!brief) return [];
      const { withdrawnAt, withdrawalReason } = row;
      return {
        ...brief,
        withdrawal:
          withdrawnAt && withdrawalReason
            ? { reason: withdrawalReason, at: withdrawnAt.toISOString() }
            : null,
        product: row.product,
        views: row._count.scanEvents,
      };
    });
  }
}
