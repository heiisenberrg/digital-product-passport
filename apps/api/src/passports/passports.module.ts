import { Module } from '@nestjs/common';
import { PublicPassportsController } from './public-passports.controller.js';
import { PublicPassportsService } from './public-passports.service.js';
import { PublishingController } from './publishing.controller.js';
import { PublishingService } from './publishing.service.js';
import { QrCodesController } from './qr-codes.controller.js';
import { QrCodesService } from './qr-codes.service.js';

/**
 * Passports: publishing a product as a frozen, verifiable version,
 * previewing how its passport looks, the public page anyone can open, and
 * the QR code that leads to it.
 */
@Module({
  controllers: [
    PublishingController,
    PublicPassportsController,
    QrCodesController,
  ],
  providers: [PublishingService, PublicPassportsService, QrCodesService],
})
export class PassportsModule {}
