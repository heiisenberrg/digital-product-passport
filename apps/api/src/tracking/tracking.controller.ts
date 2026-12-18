import {
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Redirect,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import {
  ApiNoContentResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { z } from 'zod';
import { ApiErrorResponses } from '../common/openapi/api-error-responses.decorator.js';
import {
  overScanLimit,
  ScanThrottlerGuard,
  TrackingThrottlerGuard,
} from './tracking-throttler.guard.js';
import { TrackingService } from './tracking.service.js';
import { visitorOf } from './visitor.js';

const publicId = z.uuid('Not a passport id.');

/**
 * How visits are counted: a QR code encodes PUBLIC_BASE_URL/q/{publicId},
 * which records the scan and forwards to the page; the page itself reports a
 * direct visit. No sign-in; 60 requests a minute per IP for both together,
 * past which a scan still forwards, unrecorded.
 */
@ApiTags('Tracking')
@Public()
@Controller()
export class TrackingController {
  constructor(private readonly tracking: TrackingService) {}

  @Get('q/:publicId')
  @UseGuards(ScanThrottlerGuard)
  @Redirect()
  // Every scan has to reach the API to be counted.
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Open a scanned QR code',
    description:
      'What the code encodes. Records the scan (withdrawn passports’ too; ' +
      'an unknown passport records nothing) and forwards to the passport ' +
      'page with ?src=qr, which then doesn’t count the visit again. Past 60 ' +
      'tracking requests a minute from one address it still forwards, ' +
      'without recording the scan.',
  })
  @ApiResponse({ status: 302, description: 'To /passport/{publicId}?src=qr.' })
  @ApiErrorResponses(400)
  async scan(
    @Param('publicId', { schema: publicId }) id: string,
    @Req() request: Request,
  ): Promise<{ url: string; statusCode: number }> {
    if (!overScanLimit(request)) {
      await this.tracking.recordScan(id, visitorOf(request));
    }
    return { url: this.tracking.passportPage(id), statusCode: 302 };
  }

  @Post('passport/:publicId/views')
  @UseGuards(TrackingThrottlerGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Count a direct visit',
    description:
      'The public page calls it once per browser session when it wasn’t ' +
      'opened from a QR code (a scan is counted by /q).',
  })
  @ApiNoContentResponse({ description: 'Counted.' })
  @ApiErrorResponses(400, 404, 410, 429)
  async view(
    @Param('publicId', { schema: publicId }) id: string,
    @Req() request: Request,
  ): Promise<void> {
    await this.tracking.recordView(id, visitorOf(request));
  }
}
