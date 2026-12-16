import { Controller, Get, Param } from '@nestjs/common';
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
import type { AuthUser } from '../auth/authenticated-user.js';
import { ApiErrorResponses } from '../common/openapi/api-error-responses.decorator.js';
import {
  type PassportVersionView,
  passportVersionSchema,
  type VersionHistory,
  versionHistorySchema,
} from './passports.schemas.js';
import { VersionsService } from './versions.service.js';

const productId = z.uuid('Not a product id.');
const versionNumber = z.coerce
  .number('Not a version number.')
  .int('Not a version number.')
  .min(1, 'Not a version number.')
  .max(2_147_483_647, 'Not a version number.');

@ApiTags('Publishing')
@ApiBearerAuth()
@ApiCookieAuth()
@Controller('products/:id/versions')
export class VersionsController {
  constructor(private readonly versions: VersionsService) {}

  @Get()
  @Can.Anyone()
  @ApiOperation({
    summary: 'List the passport’s versions',
    description:
      'Every published version, newest first, with who published it and its ' +
      'content hash, and whether saved edits wait to be published. Empty ' +
      'until the first publish.',
  })
  @ApiOkResponse({ standardSchema: versionHistorySchema })
  @ApiErrorResponses(400, 401, 404)
  history(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
  ): Promise<VersionHistory> {
    return this.versions.history(user.organizationId, id);
  }

  @Get(':version')
  @Can.Anyone()
  @ApiOperation({
    summary: 'Read one version',
    description:
      'A version as its passport page showed it, read from its frozen ' +
      'content. Only the back office sees past versions: the public page ' +
      'always shows the live one. Compare two by reading both, or one with ' +
      'GET /products/{id}/preview for the saved changes.',
  })
  @ApiOkResponse({ standardSchema: passportVersionSchema })
  @ApiErrorResponses(400, 401, 404)
  version(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
    @Param('version', { schema: versionNumber }) version: number,
  ): Promise<PassportVersionView> {
    return this.versions.version(user.organizationId, id, version);
  }
}
