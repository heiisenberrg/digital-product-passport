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
  type MaterialList,
  materialListSchema,
  type ReplaceMaterialsBody,
  replaceMaterialsBodySchema,
} from './materials.schemas.js';
import { MaterialsService } from './materials.service.js';

const productId = z.uuid('Not a product id.');

@ApiTags('Products')
@ApiBearerAuth()
@ApiCookieAuth()
@Controller('products/:id/materials')
export class MaterialsController {
  constructor(private readonly materials: MaterialsService) {}

  @Get()
  @Can.Anyone()
  @ApiOperation({ summary: 'List a product’s materials' })
  @ApiOkResponse({ standardSchema: materialListSchema })
  @ApiErrorResponses(400, 401, 404)
  async list(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
  ): Promise<MaterialList> {
    return { data: await this.materials.list(user.organizationId, id) };
  }

  @Put()
  @Can.Anyone()
  @ApiOperation({
    summary: 'Replace a product’s materials',
    description:
      'Saves the whole list in the order sent; materials left out are ' +
      'removed. Materials are optional, but together they can’t total more ' +
      'than 100% (422); publishing needs exactly 100% when there are any. ' +
      '422 also when a country isn’t in GET /countries.',
  })
  @ApiOkResponse({ standardSchema: materialListSchema })
  @ApiErrorResponses(400, 401, 404, 422)
  async replace(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
    @Body({ schema: replaceMaterialsBodySchema }) body: ReplaceMaterialsBody,
  ): Promise<MaterialList> {
    return { data: await this.materials.replace(user, id, body) };
  }
}
