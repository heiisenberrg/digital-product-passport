import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { z } from 'zod';
import type { AuthUser } from '../auth/authenticated-user.js';
import { ForbiddenError } from '../common/errors/domain-errors.js';
import { ApiErrorResponses } from '../common/openapi/api-error-responses.decorator.js';
import { ApiQueryParams } from '../common/openapi/api-query-params.decorator.js';
import { isAdmin, ProductPolicy } from './product.policy.js';
import {
  type CreateProductBody,
  createProductBodySchema,
  type ProductList,
  type ProductListQuery,
  productListQuerySchema,
  productListSchema,
  type ProductView,
  productSchema,
  type UpdateProductBody,
  updateProductBodySchema,
} from './products.schemas.js';
import { ProductsService } from './products.service.js';

const productId = z.uuid('Not a product id.');

@ApiTags('Products')
@ApiBearerAuth()
@ApiCookieAuth()
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @Can.Anyone()
  @ApiOperation({
    summary: 'List products',
    description:
      'One page of the organization’s products, deleted ones left out: searched ' +
      '(q), filtered by status, category and country of origin, and sorted. ' +
      'meta.total counts the matches on all pages; counts covers the whole ' +
      'catalogue, whatever the search and filters. With deleted=only, the ' +
      'deleted products instead (administrators only, 403 otherwise).',
  })
  @ApiQueryParams(productListQuerySchema)
  @ApiOkResponse({ standardSchema: productListSchema })
  @ApiErrorResponses(400, 401, 403)
  async list(
    @CurrentUser() user: AuthUser,
    @Query({ schema: productListQuerySchema }) query: ProductListQuery,
  ): Promise<ProductList> {
    if (query.deleted && !isAdmin(user)) {
      throw new ForbiddenError('Only administrators see deleted products.');
    }
    return this.products.list(user.organizationId, query);
  }

  @Post()
  @Can.Anyone()
  @ApiOperation({
    summary: 'Create a product',
    description:
      'Saves a draft. Name, SKU, serial number and an active category are ' +
      'required; the other fields can follow. 409 when a live product already ' +
      'has this SKU and serial number, ignoring case. 422 when the category or ' +
      'country can’t be used.',
  })
  @ApiCreatedResponse({
    standardSchema: productSchema,
    headers: { Location: { description: 'The new product, /products/{id}.' } },
  })
  @ApiErrorResponses(400, 401, 409, 422)
  async create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createProductBodySchema }) body: CreateProductBody,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ProductView> {
    const product = await this.products.create(user, body);
    response.location(`/products/${product.id}`);
    return product;
  }

  @Get(':id')
  @Can.Anyone()
  @ApiOperation({ summary: 'Get a product’s general information' })
  @ApiOkResponse({ standardSchema: productSchema })
  @ApiErrorResponses(400, 401, 404)
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
  ): Promise<ProductView> {
    return this.products.get(user.organizationId, id);
  }

  @Patch(':id')
  @Can.Anyone()
  @ApiOperation({
    summary: 'Edit a product’s general information',
    description:
      'Only the fields sent change; null clears an optional field. A product ' +
      'keeps a category that was archived, but can’t be moved into one (422). ' +
      'A published product’s passport doesn’t change until it is published again.',
  })
  @ApiOkResponse({ standardSchema: productSchema })
  @ApiErrorResponses(400, 401, 404, 409, 422)
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
    @Body({ schema: updateProductBodySchema }) body: UpdateProductBody,
  ): Promise<ProductView> {
    return this.products.update(user, id, body);
  }

  @Delete(':id')
  @Can(ProductPolicy, 'delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete a product',
    description:
      'Administrators only. The product leaves the app and its SKU and serial ' +
      'number can be used again. Its passport, if published, is withdrawn: ' +
      'its link then says so. 404 when it was already deleted.',
  })
  @ApiNoContentResponse({ description: 'Deleted.' })
  @ApiErrorResponses(400, 401, 403, 404)
  async delete(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
  ): Promise<void> {
    await this.products.delete(user, id);
  }

  @Post(':id/restore')
  @Can(ProductPolicy, 'restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Restore a deleted product',
    description:
      'Administrators only. The product returns as it was. A passport its ' +
      'delete withdrew is active again, with the same ID, QR code and ' +
      'version; one unpublished before the delete stays withdrawn. 409 when ' +
      'it isn’t deleted, or when a live product now has its SKU and serial number.',
  })
  @ApiOkResponse({ standardSchema: productSchema })
  @ApiErrorResponses(400, 401, 403, 404, 409)
  restore(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
  ): Promise<ProductView> {
    return this.products.restore(user, id);
  }
}
