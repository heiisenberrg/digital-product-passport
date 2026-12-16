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
import { ApiErrorResponses } from '../common/openapi/api-error-responses.decorator.js';
import { ApiQueryParams } from '../common/openapi/api-query-params.decorator.js';
import {
  type PassportList,
  type PassportListQuery,
  passportListQuerySchema,
  passportListSchema,
} from './passports.schemas.js';
import { PassportsService } from './passports.service.js';

@ApiTags('Passports')
@ApiBearerAuth()
@ApiCookieAuth()
@Controller('passports')
export class PassportsController {
  constructor(private readonly passports: PassportsService) {}

  @Get()
  @Can.Anyone()
  @ApiOperation({
    summary: 'List passports',
    description:
      'One page of the passports the organization has published, withdrawn ' +
      'ones included (with why and when): active first, then the most ' +
      'recently published first. Searched by product or passport ID (q) and ' +
      'filtered by status; counts covers all of them, for the tabs.',
  })
  @ApiQueryParams(passportListQuerySchema)
  @ApiOkResponse({ standardSchema: passportListSchema })
  @ApiErrorResponses(400, 401)
  async list(
    @CurrentUser() user: AuthUser,
    @Query({ schema: passportListQuerySchema }) query: PassportListQuery,
  ): Promise<PassportList> {
    return this.passports.list(user.organizationId, query);
  }
}
