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
import { ApiErrorResponses } from '../common/openapi/api-error-responses.decorator.js';
import { type PassportList, passportListSchema } from './passports.schemas.js';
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
      'Every passport the organization has published, withdrawn ones ' +
      'included (with why and when): active first, then the most recently ' +
      'published first.',
  })
  @ApiOkResponse({ standardSchema: passportListSchema })
  @ApiErrorResponses(401)
  async list(@CurrentUser() user: AuthUser): Promise<PassportList> {
    return { data: await this.passports.list(user.organizationId) };
  }
}
