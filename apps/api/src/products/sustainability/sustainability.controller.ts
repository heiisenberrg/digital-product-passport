import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../../auth/authenticated-user.js';
import { ApiErrorResponses } from '../../common/openapi/api-error-responses.decorator.js';
import {
  type SaveSustainabilityBody,
  saveSustainabilityBodySchema,
  type SustainabilityView,
  sustainabilitySchema,
} from './sustainability.schemas.js';
import { SustainabilityService } from './sustainability.service.js';

const productId = z.uuid('Not a product id.');

@ApiTags('Products')
@ApiBearerAuth()
@ApiCookieAuth()
@Controller('products/:id/sustainability')
export class SustainabilityController {
  constructor(private readonly sustainability: SustainabilityService) {}

  @Get()
  @Can.Anyone()
  @ApiOperation({
    summary: 'Get a product’s sustainability figures',
    description: 'Every figure is null until it is first saved.',
  })
  @ApiOkResponse({ standardSchema: sustainabilitySchema })
  @ApiErrorResponses(400, 401, 404)
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
  ): Promise<SustainabilityView> {
    return this.sustainability.get(user.organizationId, id);
  }

  @Put()
  @Can.Anyone()
  @ApiOperation({
    summary: 'Save a product’s sustainability figures',
    description:
      'All five, null for one not known yet: a draft can save some of them, ' +
      'and publishing needs all five.',
  })
  @ApiOkResponse({ standardSchema: sustainabilitySchema })
  @ApiErrorResponses(400, 401, 404)
  save(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
    @Body({ schema: saveSustainabilityBodySchema })
    body: SaveSustainabilityBody,
  ): Promise<SustainabilityView> {
    return this.sustainability.save(user, id, body);
  }
}
