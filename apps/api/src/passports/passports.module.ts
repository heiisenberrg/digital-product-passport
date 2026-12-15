import { Module } from '@nestjs/common';
import { PublicPassportsController } from './public-passports.controller.js';
import { PublicPassportsService } from './public-passports.service.js';
import { PublishingController } from './publishing.controller.js';
import { PublishingService } from './publishing.service.js';

/**
 * Passports: publishing a product as a frozen, verifiable version,
 * previewing how its passport looks, and the public page anyone can open.
 */
@Module({
  controllers: [PublishingController, PublicPassportsController],
  providers: [PublishingService, PublicPassportsService],
})
export class PassportsModule {}
