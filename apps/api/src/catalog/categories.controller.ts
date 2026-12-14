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
import { z } from 'zod';
import type { AuthUser } from '../auth/authenticated-user.js';
import { ApiErrorResponses } from '../common/openapi/api-error-responses.decorator.js';
import {
  type CategoryList,
  categoryListSchema,
  type CategoryNameBody,
  categoryNameBodySchema,
  type CategoryView,
  categorySchema,
} from './catalog.schemas.js';
import { CategoriesService } from './categories.service.js';
import { CategoryPolicy } from './category.policy.js';

const categoryId = z.uuid('Not a category id.');

@ApiTags('Catalog')
@ApiBearerAuth()
@ApiCookieAuth()
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  @Can.Anyone()
  @ApiOperation({
    summary: 'List categories',
    description:
      'Active and archived categories of the signed-in user’s organization. ' +
      'Pickers show only the active ones (`archivedAt` null).',
  })
  @ApiOkResponse({ standardSchema: categoryListSchema })
  @ApiErrorResponses(401)
  async list(@CurrentUser() user: AuthUser): Promise<CategoryList> {
    return { data: await this.categories.list(user.organizationId) };
  }

  @Post()
  @Can(CategoryPolicy, 'manage')
  @ApiOperation({
    summary: 'Add a category',
    description:
      'Administrators only. 409 when an active category has the same name, ignoring case.',
  })
  @ApiCreatedResponse({ standardSchema: categorySchema })
  @ApiErrorResponses(400, 401, 403, 409)
  create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: categoryNameBodySchema }) body: CategoryNameBody,
  ): Promise<CategoryView> {
    return this.categories.create(user.organizationId, body.name);
  }

  @Patch(':id')
  @Can(CategoryPolicy, 'manage')
  @ApiOperation({
    summary: 'Rename a category',
    description:
      'Administrators only. Products keep their category. ' +
      '409 when the name is taken, or when the category is archived.',
  })
  @ApiOkResponse({ standardSchema: categorySchema })
  @ApiErrorResponses(400, 401, 403, 404, 409)
  rename(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: categoryId }) id: string,
    @Body({ schema: categoryNameBodySchema }) body: CategoryNameBody,
  ): Promise<CategoryView> {
    return this.categories.rename(user.organizationId, id, body.name);
  }

  @Delete(':id')
  @Can(CategoryPolicy, 'manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Archive a category',
    description:
      'Administrators only. The category leaves the pickers, products that use it keep it, ' +
      'and its name can be used again. Archiving an archived category changes nothing.',
  })
  @ApiNoContentResponse({ description: 'Archived.' })
  @ApiErrorResponses(400, 401, 403, 404)
  async archive(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: categoryId }) id: string,
  ): Promise<void> {
    await this.categories.archive(user.organizationId, id);
  }
}
