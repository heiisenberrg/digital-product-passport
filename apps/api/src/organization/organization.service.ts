import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { StoredUpload } from '@nestjs/storage';
import { changesOf } from '../audit/audit-changes.js';
import { recordChange } from '../audit/audit-log.js';
import type { AuthUser } from '../auth/authenticated-user.js';
import { NotFoundError } from '../common/errors/domain-errors.js';
import type { Env } from '../config/env.schema.js';
import { FILE_SUMMARY_FIELDS, toFileSummary } from '../files/files.schemas.js';
import { FilesService } from '../files/files.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  OrganizationView,
  UpdateOrganizationBody,
} from './organization.schemas.js';

const ORGANIZATION_FIELDS = {
  id: true,
  name: true,
  slug: true,
  website: true,
  brandColor: true,
  timezone: true,
  logoFile: { select: FILE_SUMMARY_FIELDS },
} as const satisfies Prisma.OrganizationSelect;

type OrganizationRow = Prisma.OrganizationGetPayload<{
  select: typeof ORGANIZATION_FIELDS;
}>;

/**
 * The signed-in user's organization: its public profile (name, logo, website,
 * brand colour) and its time zone. A replaced or removed logo stays stored:
 * a published passport may show it.
 */
@Injectable()
export class OrganizationService {
  private readonly publicBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
    config: ConfigService<Env, true>,
  ) {
    this.publicBaseUrl = config.get('PUBLIC_BASE_URL', { infer: true });
  }

  async get(organizationId: string): Promise<OrganizationView> {
    const row = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: ORGANIZATION_FIELDS,
    });
    if (!row) throw new NotFoundError('Organization');
    return this.toView(row);
  }

  /** Only the fields sent change. Sending nothing changes nothing. */
  async update(
    user: AuthUser,
    body: UpdateOrganizationBody,
  ): Promise<OrganizationView> {
    const { organizationId } = user;
    if (Object.keys(body).length === 0) return this.get(organizationId);
    const row = await this.prisma.$transaction(async (tx) => {
      const before = await tx.organization.findUniqueOrThrow({
        where: { id: organizationId },
        select: ORGANIZATION_FIELDS,
      });
      const after = await tx.organization.update({
        where: { id: organizationId },
        data: body,
        select: ORGANIZATION_FIELDS,
      });
      const changes = changesOf([
        ['name', before.name, after.name],
        ['website', before.website, after.website],
        ['brand colour', before.brandColor, after.brandColor],
        ['time zone', before.timezone, after.timezone],
      ]);
      if (changes.length > 0) {
        await recordChange(tx, user, {
          action: 'ORGANIZATION_UPDATED',
          entity: organizationEntity(after),
          changes,
        });
      }
      return after;
    });
    return this.toView(row);
  }

  /** Sets the logo, replacing any there was. */
  async setLogo(
    user: AuthUser,
    upload: StoredUpload,
  ): Promise<OrganizationView> {
    const file = await this.files.newFile(user, upload);
    const row = await this.prisma.$transaction(async (tx) => {
      const before = await tx.organization.findUniqueOrThrow({
        where: { id: user.organizationId },
        select: { logoFile: { select: { originalName: true } } },
      });
      const saved = await tx.file.create({ data: file, select: { id: true } });
      const after = await tx.organization.update({
        where: { id: user.organizationId },
        data: { logoFileId: saved.id },
        select: ORGANIZATION_FIELDS,
      });
      await recordChange(tx, user, {
        action: 'LOGO_UPDATED',
        entity: organizationEntity(after),
        changes: changesOf([
          [
            'logo',
            before.logoFile?.originalName ?? null,
            after.logoFile?.originalName ?? null,
          ],
        ]),
      });
      return after;
    });
    return this.toView(row);
  }

  /** Removing a logo when there is none changes nothing. */
  async removeLogo(user: AuthUser): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.organization.findUniqueOrThrow({
        where: { id: user.organizationId },
        select: ORGANIZATION_FIELDS,
      });
      const { count } = await tx.organization.updateMany({
        where: { id: user.organizationId, logoFileId: { not: null } },
        data: { logoFileId: null },
      });
      if (count === 0) return;
      await recordChange(tx, user, {
        action: 'LOGO_REMOVED',
        entity: organizationEntity(before),
        changes: changesOf([
          ['logo', before.logoFile?.originalName ?? null, null],
        ]),
      });
    });
  }

  private toView(row: OrganizationRow): OrganizationView {
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      website: row.website,
      brandColor: row.brandColor,
      timezone: row.timezone,
      logo: row.logoFile && toFileSummary(row.logoFile),
      publicBaseUrl: this.publicBaseUrl,
    };
  }
}

function organizationEntity(row: { id: string; name: string }) {
  return { type: 'ORGANIZATION' as const, id: row.id, name: row.name };
}
