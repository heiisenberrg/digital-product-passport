import { Module } from '@nestjs/common';
import { GeoLocator, IpGeoLocator } from './geo-locator.js';
import { TrackingController } from './tracking.controller.js';
import { TrackingService } from './tracking.service.js';

/**
 * Visits to public passports: the QR code's /q redirect and the page's view
 * beacon, each recorded as a scan event. Country lookup stays local.
 */
@Module({
  controllers: [TrackingController],
  providers: [TrackingService, { provide: GeoLocator, useClass: IpGeoLocator }],
})
export class TrackingModule {}
