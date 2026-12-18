import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { dayIn, todayIn } from '../common/dates.js';
import { NotFoundError } from '../common/errors/domain-errors.js';
import type { Env } from '../config/env.schema.js';
import { fileUrl } from '../files/files.schemas.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { passportUrl } from '../products/products.service.js';
import { contentHash } from './content-hash.js';
import { readSnapshot } from './passport-snapshot.js';
import { toPassportView } from './passport-view.js';
import type {
  PassportVersionSummary,
  PassportVersionView,
  VersionHistory,
} from './passports.schemas.js';
import { productsWithPendingChanges } from './pending-changes.js';

const VERSION_FIELDS = {
  id: true,
  version: true,
  publishedAt: true,
  contentHash: true,
  publishedBy: { select: { name: true } },
} as const satisfies Prisma.PassportVersionSelect;

type VersionRow = Prisma.PassportVersionGetPayload<{
  select: typeof VERSION_FIELDS;
}>;

/** What a version needs from its passport to say whether it is live. */
interface LiveState {
  status: 'ACTIVE' | 'WITHDRAWN';
  currentVersionId: string | null;
}

/**
 * A product's passport versions, for the back office: the list, any one of
 * them as its page showed it, and whether saved edits wait to be published.
 * Versions are read only from their frozen snapshots. The public page shows
 * only the live one.
 */
@Injectable()
export class VersionsService {
  private readonly publicBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.publicBaseUrl = config.get('PUBLIC_BASE_URL', { infer: true });
  }

  async history(
    organizationId: string,
    productId: string,
  ): Promise<VersionHistory> {
    const [product, pending] = await Promise.all([
      this.prisma.product.findFirst({
        where: { id: productId, organizationId, deletedAt: null },
        select: {
          updatedAt: true,
          updatedBy: { select: { name: true } },
          passport: {
            select: {
              status: true,
              currentVersionId: true,
              versions: {
                orderBy: { version: 'desc' },
                select: VERSION_FIELDS,
              },
            },
          },
        },
      }),
      productsWithPendingChanges(this.prisma, organizationId, [productId]),
    ]);
    if (!product) throw new NotFoundError('Product');

    const { passport } = product;
    return {
      pendingChanges: pending.has(productId)
        ? {
            savedAt: product.updatedAt.toISOString(),
            savedBy: product.updatedBy.name,
          }
        : null,
      versions: passport
        ? passport.versions.map((row) => toVersionSummary(row, passport))
        : [],
    };
  }

  /**
   * One version as its passport page showed it, with whether its content
   * still hashes to the value saved when it was published. 404 for a version
   * the product doesn't have.
   */
  async version(
    organizationId: string,
    productId: string,
    version: number,
  ): Promise<PassportVersionView> {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, organizationId, deletedAt: null },
      select: {
        organization: { select: { timezone: true } },
        passport: {
          select: {
            publicId: true,
            status: true,
            currentVersionId: true,
            firstPublishedAt: true,
            withdrawnAt: true,
            versions: {
              where: { version },
              select: { ...VERSION_FIELDS, snapshot: true },
            },
          },
        },
      },
    });
    if (!product) throw new NotFoundError('Product');
    const { passport } = product;
    const [row] = passport?.versions ?? [];
    if (!passport || !row) throw new NotFoundError('Version');

    const timeZone = product.organization.timezone;
    const snapshot = readSnapshot(row.snapshot);
    const summary = toVersionSummary(row, passport);
    return {
      ...summary,
      passport: toPassportView(snapshot, {
        preview: false,
        passport: {
          publicId: passport.publicId,
          url: passportUrl(this.publicBaseUrl, passport.publicId),
          status: passport.status,
          version: row.version,
          firstPublishedAt: passport.firstPublishedAt.toISOString(),
          publishedAt: summary.publishedAt,
          withdrawnAt: passport.withdrawnAt?.toISOString() ?? null,
          createdOn: dayIn(timeZone, passport.firstPublishedAt),
          qrCode: `/products/${productId}/qr`,
          verification: {
            verified: contentHash(snapshot) === row.contentHash,
            contentHash: row.contentHash,
          },
        },
        fileUrl,
        today: todayIn(timeZone),
      }),
    };
  }
}

function toVersionSummary(
  row: VersionRow,
  passport: LiveState,
): PassportVersionSummary {
  return {
    version: row.version,
    publishedAt: row.publishedAt.toISOString(),
    publishedBy: row.publishedBy.name,
    contentHash: row.contentHash,
    live: passport.status === 'ACTIVE' && passport.currentVersionId === row.id,
  };
}
