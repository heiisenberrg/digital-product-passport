import { Module } from '@nestjs/common';
import { GeoLocator, MockGeoLocator } from './geo-locator.js';
import { TrackingController } from './tracking.controller.js';
import { TrackingService } from './tracking.service.js';

/**
 * Visits to public passports: the QR code's /q redirect and the page's view
 * beacon, each recorded as a scan event. The country comes from a mock, as
 * the brief allows; a real GeoIP lookup would replace MockGeoLocator here.
 */
@Module({
  controllers: [TrackingController],
  providers: [
    TrackingService,
    { provide: GeoLocator, useClass: MockGeoLocator },
  ],
})
export class TrackingModule {}
