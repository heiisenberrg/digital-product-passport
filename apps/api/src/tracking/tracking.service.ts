import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoneError, NotFoundError } from '../common/errors/domain-errors.js';
import type { Env } from '../config/env.schema.js';
import type { ScanSource } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { GeoLocator } from './geo-locator.js';
import { parseUserAgent } from './user-agent.js';
import type { Visitor } from './visitor.js';

/**
 * Counts the visits to public passports: QR scans and direct visits. Each one
 * is a scan event with what the visitor's request says (address, browser,
 * system, language) and an approximate country.
 */
@Injectable()
export class TrackingService {
  private readonly logger = new Logger(TrackingService.name);
  private readonly publicBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly geo: GeoLocator,
    config: ConfigService<Env, true>,
  ) {
    this.publicBaseUrl = config.get('PUBLIC_BASE_URL', { infer: true });
  }

  /** Where a scan of the QR code lands. */
  passportPage(publicId: string): string {
    return `${this.publicBaseUrl}/passport/${publicId}?src=qr`;
  }

  /**
   * A QR scan. Withdrawn passports' scans count too: the code is still
   * printed on the product. An unknown passport records nothing. Never fails
   * the scan's redirect: an event that can't be saved is logged and dropped.
   */
  async recordScan(publicId: string, visitor: Visitor): Promise<void> {
    try {
      const passport = await this.prisma.passport.findUnique({
        where: { publicId },
        select: { id: true, organizationId: true },
      });
      if (passport) await this.record(passport, 'QR', visitor);
    } catch (error) {
      this.logger.error(
        `Couldn’t record a QR scan of ${publicId}: ${String(error)}`,
      );
    }
  }

  /**
   * A direct visit, from the public page's beacon (once per browser session,
   * and not after a QR scan, which was counted already). 404 for an unknown
   * passport, 410 once withdrawn: its page shows no passport to count.
   */
  async recordView(publicId: string, visitor: Visitor): Promise<void> {
    const passport = await this.prisma.passport.findUnique({
      where: { publicId },
      select: {
        id: true,
        organizationId: true,
        status: true,
        currentVersionId: true,
      },
    });
    if (!passport?.currentVersionId) throw new NotFoundError('Passport');
    if (passport.status === 'WITHDRAWN') {
      throw new GoneError('This passport was withdrawn.');
    }
    await this.record(passport, 'DIRECT', visitor);
  }

  private async record(
    passport: { id: string; organizationId: string },
    source: ScanSource,
    visitor: Visitor,
  ): Promise<void> {
    await this.prisma.scanEvent.create({
      data: {
        passportId: passport.id,
        organizationId: passport.organizationId,
        source,
        ipAddress: visitor.ip,
        userAgent: visitor.userAgent,
        ...parseUserAgent(visitor.userAgent, visitor.clientHints),
        language: visitor.language,
        countryCode: await this.geo.countryOf(visitor),
      },
    });
  }
}
