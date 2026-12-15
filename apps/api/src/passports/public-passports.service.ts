import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { dayIn, todayIn } from '../common/dates.js';
import { GoneError, NotFoundError } from '../common/errors/domain-errors.js';
import type { Env } from '../config/env.schema.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { toPassportBrief } from '../products/products.service.js';
import { contentHash } from './content-hash.js';
import { readSnapshot, snapshotFiles } from './passport-snapshot.js';
import { toPassportOrganization, toPassportView } from './passport-view.js';
import type { PublicPassport, WithdrawnPassport } from './passports.schemas.js';

const PASSPORT_FIELDS = {
  organizationId: true,
  publicId: true,
  status: true,
  withdrawnAt: true,
  firstPublishedAt: true,
  organization: { select: { timezone: true } },
  currentVersion: {
    select: {
      version: true,
      publishedAt: true,
      snapshot: true,
      contentHash: true,
    },
  },
} as const satisfies Prisma.PassportSelect;

type PassportRow = Prisma.PassportGetPayload<{
  select: typeof PASSPORT_FIELDS;
}>;

/** Where the public page gets one of its files. */
export function publicFileUrl(publicId: string, fileId: string): string {
  return `/passport/${publicId}/files/${fileId}`;
}

/**
 * Passports as anyone sees them, signed in or not: the live version, read
 * only from its frozen snapshot, never from the editable product.
 */
@Injectable()
export class PublicPassportsService {
  private readonly publicBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.publicBaseUrl = config.get('PUBLIC_BASE_URL', { infer: true });
  }

  /**
   * The live version, with whether its content still hashes to the value saved
   * when it was published. 404 for an unknown id, 410 once withdrawn.
   */
  async view(publicId: string): Promise<PublicPassport> {
    const { row, version } = await this.find(publicId);
    const snapshot = readSnapshot(version.snapshot);
    const timeZone = row.organization.timezone;
    const fileUrl = (fileId: string) => publicFileUrl(publicId, fileId);

    if (row.status === 'WITHDRAWN') {
      const withdrawn: WithdrawnPassport = {
        publicId,
        withdrawnOn: dayIn(timeZone, row.withdrawnAt ?? new Date()),
        organization: toPassportOrganization(snapshot.organization, fileUrl),
      };
      throw new GoneError('This passport was withdrawn.', {
        passport: withdrawn,
      });
    }

    const brief = toPassportBrief(row, this.publicBaseUrl);
    if (!brief) throw new NotFoundError('Passport');
    return toPassportView(snapshot, {
      preview: false,
      passport: {
        ...brief,
        createdOn: dayIn(timeZone, row.firstPublishedAt),
        qrCode: `/passport/${publicId}/qr`,
        verification: {
          verified: contentHash(snapshot) === version.contentHash,
          contentHash: version.contentHash,
        },
      },
      fileUrl,
      today: todayIn(timeZone),
    });
  }

  /**
   * A file the live version shows, and only those: a draft's new photo isn't
   * public until it is published. A withdrawn passport keeps only its
   * organization's logo, for the page that says it was withdrawn.
   */
  async file(
    publicId: string,
    fileId: string,
  ): Promise<{ storageKey: string; originalName: string }> {
    const { row, version } = await this.find(publicId);
    const snapshot = readSnapshot(version.snapshot);
    const shown = snapshotFiles(snapshot).get(fileId);
    if (!shown) throw new NotFoundError('File');
    if (
      row.status === 'WITHDRAWN' &&
      snapshot.organization.logo?.id !== fileId
    ) {
      throw new GoneError('This passport was withdrawn.');
    }

    // Same id and same bytes as when it was published.
    const file = await this.prisma.file.findFirst({
      where: {
        id: fileId,
        organizationId: row.organizationId,
        sha256: shown.sha256,
      },
      select: { storageKey: true, originalName: true },
    });
    if (!file) throw new NotFoundError('File');
    return file;
  }

  private async find(publicId: string): Promise<{
    row: PassportRow;
    version: NonNullable<PassportRow['currentVersion']>;
  }> {
    const row = await this.prisma.passport.findUnique({
      where: { publicId },
      select: PASSPORT_FIELDS,
    });
    // A passport is made together with its first version; without one it was never published.
    if (!row?.currentVersion) throw new NotFoundError('Passport');
    return { row, version: row.currentVersion };
  }
}
