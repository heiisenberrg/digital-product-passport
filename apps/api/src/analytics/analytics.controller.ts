import { Controller, Get, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/authenticated-user.js';
import { CacheService } from '../cache/cache.service.js';
import { ApiErrorResponses } from '../common/openapi/api-error-responses.decorator.js';
import { ApiQueryParams } from '../common/openapi/api-query-params.decorator.js';
import {
  type Analytics,
  type AnalyticsQuery,
  analyticsQuerySchema,
  analyticsSchema,
} from './analytics.schemas.js';
import { AnalyticsService } from './analytics.service.js';

/** Scans reach analytics within a minute; the organization's own changes at once. */
const ANALYTICS_TTL_MS = 60_000;

const DAYS = { '7': 7, '30': 30, '90': 90 } as const;

@ApiTags('Analytics')
@ApiBearerAuth()
@ApiCookieAuth()
@Controller('analytics')
export class AnalyticsController {
  constructor(
    private readonly analytics: AnalyticsService,
    private readonly cache: CacheService,
  ) {}

  @Get()
  @Can.Anyone()
  @ApiOperation({
    summary: 'Scan analytics',
    description:
      'QR scans and direct visits to the organization’s passports, ' +
      'withdrawn ones included: today, the last 7 days, and for the ' +
      'period a daily series, the most viewed products and the share of ' +
      'countries, browsers, systems and languages. Days start at midnight ' +
      'in the organization’s time zone. With productId, the same figures ' +
      'for that product alone.',
  })
  @ApiQueryParams(analyticsQuerySchema)
  @ApiOkResponse({ standardSchema: analyticsSchema })
  @ApiErrorResponses(400, 401, 404)
  async summary(
    @CurrentUser() user: AuthUser,
    @Query({ schema: analyticsQuerySchema }) query: AnalyticsQuery,
  ): Promise<Analytics> {
    const { organizationId } = user;
    return this.cache.remember(
      organizationId,
      `analytics:v1:${query.days}:${query.productId ?? 'all'}`,
      ANALYTICS_TTL_MS,
      () =>
        this.analytics.summary(
          organizationId,
          DAYS[query.days],
          query.productId,
        ),
    );
  }
}
