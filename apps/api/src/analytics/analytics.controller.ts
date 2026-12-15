import { Controller, Get, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/authenticated-user.js';
import { ApiErrorResponses } from '../common/openapi/api-error-responses.decorator.js';
import {
  type Analytics,
  type AnalyticsQuery,
  analyticsQuerySchema,
  analyticsSchema,
  PERIODS,
} from './analytics.schemas.js';
import { AnalyticsService } from './analytics.service.js';

const DAYS = { '7': 7, '30': 30, '90': 90 } as const;

@ApiTags('Analytics')
@ApiBearerAuth()
@ApiCookieAuth()
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get()
  @Can.Anyone()
  @ApiOperation({
    summary: 'Scan analytics',
    description:
      'QR scans and direct visits to the organization’s passports, ' +
      'withdrawn ones included: today, the last 7 days, and for the ' +
      'period a daily series, the most viewed products and the share of ' +
      'countries, browsers, systems and languages. Days start at midnight ' +
      'in the organization’s time zone.',
  })
  @ApiQuery({
    name: 'days',
    required: false,
    enum: PERIODS,
    description: 'Default 7. The period: the last 7, 30 or 90 days.',
  })
  @ApiOkResponse({ standardSchema: analyticsSchema })
  @ApiErrorResponses(400, 401)
  async summary(
    @CurrentUser() user: AuthUser,
    @Query({ schema: analyticsQuerySchema }) query: AnalyticsQuery,
  ): Promise<Analytics> {
    return this.analytics.summary(user.organizationId, DAYS[query.days]);
  }
}
