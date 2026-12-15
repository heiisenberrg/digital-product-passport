import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AuthUser } from '../auth/authenticated-user.js';
import { dayIn, todayIn } from '../common/dates.js';
import { NotFoundError } from '../common/errors/domain-errors.js';
import type { Env } from '../config/env.schema.js';
import { fileUrl } from '../files/files.schemas.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { PassportBrief } from '../products/products.schemas.js';
import {
  PASSPORT_BRIEF_FIELDS,
  toPassportBrief,
} from '../products/products.service.js';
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
 * Publishing a product: what it still needs, how its passport would look,
 * and the publish itself. Each publish freezes the product's saved data as a
 * new version of its passport. The first one also creates the passport, with
 * the public id its link and QR code keep for good.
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
   * time). 422 naming what's missing when it isn't ready.
   */
  async publish(user: AuthUser, productId: string): Promise<PassportBrief> {
    const { organizationId } = user;

    return this.prisma.$transaction(async (tx) => {
      // Locks the product: a second publish waits and becomes the next
      // version, and a section being saved (which updates this row) lands
      // either wholly before the snapshot or wholly after it.
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM products
        WHERE id = ${productId}::uuid
          AND organization_id = ${organizationId}::uuid
          AND deleted_at IS NULL
        FOR UPDATE`;
      if (locked.length === 0) throw new NotFoundError('Product');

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
      const passport =
        (await tx.passport.findUnique({
          where: { productId },
          select: { id: true, currentVersion: { select: { version: true } } },
        })) ??
        (await tx.passport.create({
          data: { organizationId, productId, firstPublishedAt: now },
          select: { id: true, currentVersion: { select: { version: true } } },
        }));

      const version = await tx.passportVersion.create({
        data: {
          passportId: passport.id,
          version: (passport.currentVersion?.version ?? 0) + 1,
          snapshot: snapshot as unknown as Prisma.InputJsonObject,
          contentHash: contentHash(snapshot),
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

      const brief = toPassportBrief(published, this.publicBaseUrl);
      if (!brief) throw new Error('A published passport has no version.');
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
