import { Module } from '@nestjs/common';
import { PublishingController } from './publishing.controller.js';
import { PublishingService } from './publishing.service.js';

/**
 * Passports: publishing a product as a frozen, verifiable version, and
 * previewing how its passport looks.
 */
@Module({
  controllers: [PublishingController],
  providers: [PublishingService],
})
export class PassportsModule {}
