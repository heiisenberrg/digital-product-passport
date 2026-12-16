import { Module } from '@nestjs/common';
import { PassportsController } from './passports.controller.js';
import { PassportsService } from './passports.service.js';
import { PublicPassportsController } from './public-passports.controller.js';
import { PublicPassportsService } from './public-passports.service.js';
import { PublishingController } from './publishing.controller.js';
import { PublishingPolicy } from './publishing.policy.js';
import { PublishingService } from './publishing.service.js';
import { QrCodesController } from './qr-codes.controller.js';
import { QrCodesService } from './qr-codes.service.js';
import { VersionsController } from './versions.controller.js';
import { VersionsService } from './versions.service.js';

/**
 * Passports: publishing a product as a frozen, verifiable version,
 * previewing how its passport looks, the public page anyone can open, the
 * QR code that leads to it, the back office's list of passports, and each
 * product's version history.
 */
@Module({
  controllers: [
    PublishingController,
    PublicPassportsController,
    QrCodesController,
    PassportsController,
    VersionsController,
  ],
  providers: [
    PublishingService,
    PublishingPolicy,
    PublicPassportsService,
    QrCodesService,
    PassportsService,
    VersionsService,
  ],
})
export class PassportsModule {}
