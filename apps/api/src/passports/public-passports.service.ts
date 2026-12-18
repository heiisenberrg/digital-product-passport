import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CacheService } from '../cache/cache.service.js';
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

/** A public passport is kept in the cache for an hour at most. */
const PASSPORT_TTL_MS = 60 * 60_000;
/** Change the version when the cached shape changes, so a deploy never reads old entries. */
const PASSPORT_CACHE = 'passport:v2';
/**
 * The revision of a passport's first read, before its organization is known:
 * it matches none, so the next view reads the revision first, then the
 * database, and keeps what it reads. A revision read after the database
 * could be a publish's that committed in between, kept with the old content.
 */
const FIRST_READ = 'first-read';

/**
 * A public passport as cached: the live version or the withdrawn notice, with
 * what decides whether it is still current: its organization's revision read
 * before it (FIRST_READ on a first read; undefined when Redis couldn't say:
 * then it isn't kept), and the day it was read on (expiry labels depend on
 * today).
 */
type PassportEntry = {
  organizationId: string;
  revision: string | undefined;
  timeZone: string;
  day: string;
} & (
  | { withdrawn: false; passport: PublicPassport }
  | { withdrawn: true; passport: WithdrawnPassport }
);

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
  private readonly logger = new Logger(PublicPassportsService.name);
  private readonly publicBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    config: ConfigService<Env, true>,
  ) {
    this.publicBaseUrl = config.get('PUBLIC_BASE_URL', { infer: true });
  }

  /**
   * The live version, with whether its content still hashes to the value saved
   * when it was published, and whether it came from the cache (`cache`, for
   * the X-Cache header). 404 for an unknown id, 410 once withdrawn.
   */
  async view(
    publicId: string,
  ): Promise<{ passport: PublicPassport; cache: 'hit' | 'miss' }> {
    const { entry, cache } = await this.entry(publicId);
    if (entry.withdrawn) {
      throw new GoneError('This passport was withdrawn.', {
        passport: entry.passport,
      });
    }
    return { passport: entry.passport, cache };
  }

  /**
   * From the cache while its organization has changed nothing (publishing,
   * unpublishing, deleting and restoring are changes) on the same day, for an
   * hour at most; otherwise read and kept. Unknown ids aren't cached, and a
   * first read is kept only to learn the organization (FIRST_READ). Logs
   * which, at debug level.
   */
  private async entry(
    publicId: string,
  ): Promise<{ entry: PassportEntry; cache: 'hit' | 'miss' }> {
    const key = `${PASSPORT_CACHE}:${publicId}`;
    const cached = await this.cache.get<PassportEntry>(key);
    // Read before the database once the organization is known, so a change
    // committed meanwhile can't be hidden behind this read.
    let revision: string | undefined = FIRST_READ;
    if (cached) {
      revision = await this.cache.revision(cached.organizationId);
      if (
        revision !== undefined &&
        cached.revision === revision &&
        cached.day === todayIn(cached.timeZone)
      ) {
        this.logger.debug(`Passport ${publicId}: cache hit`);
        return { entry: cached, cache: 'hit' };
      }
    }
    const entry = await this.read(publicId, revision);
    // Without a revision, nothing could tell later whether it is still current.
    if (entry.revision !== undefined) {
      await this.cache.set(key, entry, PASSPORT_TTL_MS);
    }
    this.logger.debug(`Passport ${publicId}: cache miss`);
    return { entry, cache: 'miss' };
  }

  private async read(
    publicId: string,
    revision: string | undefined,
  ): Promise<PassportEntry> {
    const { row, version } = await this.find(publicId);
    const snapshot = readSnapshot(version.snapshot);
    const timeZone = row.organization.timezone;
    const fileUrl = (fileId: string) => publicFileUrl(publicId, fileId);
    const current = {
      organizationId: row.organizationId,
      revision,
      timeZone,
      day: todayIn(timeZone),
    };

    if (row.status === 'WITHDRAWN') {
      return {
        ...current,
        withdrawn: true,
        passport: {
          publicId,
          withdrawnOn: dayIn(timeZone, row.withdrawnAt ?? new Date()),
          organization: toPassportOrganization(snapshot.organization, fileUrl),
        },
      };
    }

    const brief = toPassportBrief(row, this.publicBaseUrl);
    if (!brief) throw new NotFoundError('Passport');
    const passport = toPassportView(snapshot, {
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
      today: current.day,
    });
    return { ...current, withdrawn: false, passport };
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
