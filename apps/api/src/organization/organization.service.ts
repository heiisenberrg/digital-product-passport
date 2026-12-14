import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { StoredUpload } from '@nestjs/storage';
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
    organizationId: string,
    body: UpdateOrganizationBody,
  ): Promise<OrganizationView> {
    if (Object.keys(body).length === 0) return this.get(organizationId);
    const row = await this.prisma.organization.update({
      where: { id: organizationId },
      data: body,
      select: ORGANIZATION_FIELDS,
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
      const saved = await tx.file.create({ data: file, select: { id: true } });
      return tx.organization.update({
        where: { id: user.organizationId },
        data: { logoFileId: saved.id },
        select: ORGANIZATION_FIELDS,
      });
    });
    return this.toView(row);
  }

  /** Removing a logo when there is none changes nothing. */
  async removeLogo(organizationId: string): Promise<void> {
    await this.prisma.organization.updateMany({
      where: { id: organizationId, logoFileId: { not: null } },
      data: { logoFileId: null },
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
