import { Controller, Get } from '@nestjs/common';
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
import { type Dashboard, dashboardSchema } from './dashboard.schemas.js';
import { DashboardService } from './dashboard.service.js';

/** Scans reach the dashboard within 30 s; the organization's own changes at once. */
const DASHBOARD_TTL_MS = 30_000;

@ApiTags('Dashboard')
@ApiBearerAuth()
@ApiCookieAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(
    private readonly dashboard: DashboardService,
    private readonly cache: CacheService,
  ) {}

  @Get()
  @Can.Anyone()
  @ApiOperation({
    summary: 'Dashboard',
    description:
      'The organization at a glance: products, live and withdrawn ' +
      'passports, views this week against the week before, scans for each ' +
      'of the last 7 days, the most viewed products ever, and what needs ' +
      'attention (expired certifications, drafts missing sustainability ' +
      'figures). Days start at midnight in the organization’s time zone.',
  })
  @ApiOkResponse({ standardSchema: dashboardSchema })
  @ApiErrorResponses(401)
  async summary(@CurrentUser() user: AuthUser): Promise<Dashboard> {
    const { organizationId } = user;
    return this.cache.remember(
      organizationId,
      'dashboard:v1',
      DASHBOARD_TTL_MS,
      () => this.dashboard.summary(organizationId),
    );
  }
}
