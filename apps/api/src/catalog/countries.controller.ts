import { Controller, Get, Header } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ApiErrorResponses } from '../common/openapi/api-error-responses.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { type CountryList, countryListSchema } from './catalog.schemas.js';

@ApiTags('Catalog')
@ApiBearerAuth()
@ApiCookieAuth()
@Controller('countries')
export class CountriesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Can.Anyone()
  // The list only changes when the seed does: browsers may keep it for a day.
  @Header('Cache-Control', 'private, max-age=86400')
  @ApiOperation({
    summary: 'List countries',
    description: 'The 249 ISO 3166-1 countries, sorted by name.',
  })
  @ApiOkResponse({ standardSchema: countryListSchema })
  @ApiErrorResponses(401)
  async list(): Promise<CountryList> {
    const data = await this.prisma.country.findMany({
      orderBy: { name: 'asc' },
      select: { code: true, name: true },
    });
    return { data };
  }
}
