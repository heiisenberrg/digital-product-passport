import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AuthUser } from '../auth/authenticated-user.js';
import { dayIn, todayIn } from '../common/dates.js';
import {
  ConflictError,
  NotFoundError,
} from '../common/errors/domain-errors.js';
import type { Env } from '../config/env.schema.js';
import { fileUrl } from '../files/files.schemas.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { PassportBrief } from '../products/products.schemas.js';
import {
  PASSPORT_BRIEF_FIELDS,
  productEntity,
  toPassportBrief,
} from '../products/products.service.js';
import { recordChange } from '../audit/audit-log.js';
import { contentHash } from './content-hash.js';
import {
  buildSnapshot,
  DRAFT_FIELDS,
  ISSUER_FIELDS,
} from './passport-snapshot.js';
import { toPassportView } from './passport-view.js';
import type { PublicPassport, PublishReadiness } from './passports.schemas.js';
import { notReadyError, publishReadiness } from './publish-readiness.js';

const ORGANIZATION_FIELDS = {
  ...ISSUER_FIELDS,
  timezone: true,
} as const satisfies Prisma.OrganizationSelect;

/**
 * What a publish needs of the passport: its next version, and whether it
 * would only repeat the live one.
 */
const PUBLISHED_FIELDS = {
  id: true,
  status: true,
  currentVersion: { select: { version: true, contentHash: true } },
} as const satisfies Prisma.PassportSelect;

/**
 * Publishing a product: what it still needs, how its passport would look,
 * the publish itself, and unpublishing. Each publish freezes the product's
 * saved data as a new version of its passport. The first one also creates the
 * passport, with the public id its link and QR code keep for good.
 */
@Injectable()
export class PublishingService {
  private readonly publicBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.publicBaseUrl = config.get('PUBLIC_BASE_URL', { infer: true });
  }

  async readiness(
    organizationId: string,
    productId: string,
  ): Promise<PublishReadiness> {
    const [row, organization] = await Promise.all([
      this.draft(organizationId, productId),
      this.organization(organizationId),
    ]);
    return publishReadiness(
      buildSnapshot(row, organization),
      todayIn(organization.timezone),
    );
  }

  /** The saved draft as its passport page would show it. Shown even when it can't be published yet. */
  async preview(
    organizationId: string,
    productId: string,
  ): Promise<PublicPassport> {
    const [row, organization] = await Promise.all([
      this.draft(organizationId, productId),
      this.organization(organizationId),
    ]);
    const { passport } = row;
    const brief = passport && toPassportBrief(passport, this.publicBaseUrl);
    return toPassportView(buildSnapshot(row, organization), {
      preview: true,
      passport:
        passport && brief
          ? {
              ...brief,
              createdOn: dayIn(
                organization.timezone,
                passport.firstPublishedAt,
              ),
              qrCode: `/products/${productId}/qr`,
              verification: null,
            }
          : null,
      fileUrl,
      today: todayIn(organization.timezone),
    });
  }

  /**
   * Publishes the product's saved data as the next version (v1 the first
   * time). 422 naming what's missing when it isn't ready; 409 when the live
   * version already shows exactly this (its content hash, issuer included).
   */
  async publish(user: AuthUser, productId: string): Promise<PassportBrief> {
    const { organizationId } = user;

    return this.prisma.$transaction(async (tx) => {
      // Locks the product: a second publish waits and becomes the next
      // version, and a section being saved (which updates this row) lands
      // either wholly before the snapshot or wholly after it.
      await lockLiveProduct(tx, organizationId, productId);

      const [row, organization] = await Promise.all([
        tx.product.findUniqueOrThrow({
          where: { id: productId },
          select: DRAFT_FIELDS,
        }),
        tx.organization.findUniqueOrThrow({
          where: { id: organizationId },
          select: ORGANIZATION_FIELDS,
        }),
      ]);
      const snapshot = buildSnapshot(row, organization);
      const readiness = publishReadiness(
        snapshot,
        todayIn(organization.timezone),
      );
      if (!readiness.ready) throw notReadyError(readiness);

      const now = new Date();
      const hash = contentHash(snapshot);
      const passport =
        (await tx.passport.findUnique({
          where: { productId },
          select: PUBLISHED_FIELDS,
        })) ??
        (await tx.passport.create({
          data: { organizationId, productId, firstPublishedAt: now },
          select: PUBLISHED_FIELDS,
        }));
      // A withdrawn passport may go public again with the same content.
      const live =
        passport.status === 'ACTIVE' ? passport.currentVersion : null;
      if (live?.contentHash === hash) {
        throw new ConflictError(
          `Nothing new to publish: v${live.version} already shows this.`,
        );
      }

      const versionNumber = (passport.currentVersion?.version ?? 0) + 1;
      const version = await tx.passportVersion.create({
        data: {
          passportId: passport.id,
          version: versionNumber,
          snapshot: snapshot as unknown as Prisma.InputJsonObject,
          contentHash: hash,
          publishedById: user.id,
          publishedAt: now,
        },
        select: { id: true },
      });
      const published = await tx.passport.update({
        where: { id: passport.id },
        data: {
          currentVersionId: version.id,
          status: 'ACTIVE',
          withdrawnAt: null,
          withdrawalReason: null,
        },
        select: PASSPORT_BRIEF_FIELDS,
      });
      // Edited and published at the same moment: nothing is waiting to publish.
      await tx.product.update({
        where: { id: productId },
        data: { status: 'PUBLISHED', updatedById: user.id, updatedAt: now },
      });
      await recordChange(tx, user, {
        action: 'PASSPORT_PUBLISHED',
        entity: productEntity(productId, row.name),
        details: { version: versionNumber },
      });

      const brief = toPassportBrief(published, this.publicBaseUrl);
      if (!brief) throw new Error('A published passport has no version.');
      return brief;
    });
  }

  /**
   * Takes the passport offline: withdrawn as UNPUBLISHED, so its link says it
   * is no longer available, and the product is a draft again. The passport
   * keeps its ID and versions; the next publish makes it active again.
   */
  async unpublish(user: AuthUser, productId: string): Promise<PassportBrief> {
    return this.prisma.$transaction(async (tx) => {
      // Waits for a publish in progress, so it can't come back a moment later.
      await lockLiveProduct(tx, user.organizationId, productId);
      const { count } = await tx.passport.updateMany({
        where: { productId, status: 'ACTIVE' },
        data: {
          status: 'WITHDRAWN',
          withdrawnAt: new Date(),
          withdrawalReason: 'UNPUBLISHED',
        },
      });
      if (count === 0) {
        throw new ConflictError('Only a published product can be unpublished.');
      }
      const { name } = await tx.product.update({
        where: { id: productId },
        data: { status: 'DRAFT', updatedById: user.id },
        select: { name: true },
      });
      const passport = await tx.passport.findUniqueOrThrow({
        where: { productId },
        select: PASSPORT_BRIEF_FIELDS,
      });
      const brief = toPassportBrief(passport, this.publicBaseUrl);
      if (!brief) throw new Error('A published passport has no version.');
      await recordChange(tx, user, {
        action: 'PASSPORT_UNPUBLISHED',
        entity: productEntity(productId, name),
        details: { version: brief.version },
      });
      return brief;
    });
  }

  private async draft(organizationId: string, productId: string) {
    const row = await this.prisma.product.findFirst({
      where: { id: productId, organizationId, deletedAt: null },
      select: { ...DRAFT_FIELDS, passport: { select: PASSPORT_BRIEF_FIELDS } },
    });
    if (!row) throw new NotFoundError('Product');
    return row;
  }

  private async organization(organizationId: string) {
    const row = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: ORGANIZATION_FIELDS,
    });
    if (!row) throw new NotFoundError('Organization');
    return row;
  }
}

/** Locks the organization's live product for the transaction; 404 otherwise. */
async function lockLiveProduct(
  tx: Prisma.TransactionClient,
  organizationId: string,
  productId: string,
): Promise<void> {
  const locked = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM products
    WHERE id = ${productId}::uuid
      AND organization_id = ${organizationId}::uuid
      AND deleted_at IS NULL
    FOR UPDATE`;
  if (locked.length === 0) throw new NotFoundError('Product');
}
