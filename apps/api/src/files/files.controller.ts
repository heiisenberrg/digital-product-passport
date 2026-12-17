import { Controller, Get, Param, Req, Res } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { serveFile, StorageDisk } from '@nestjs/storage';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { z } from 'zod';
import type { AuthUser } from '../auth/authenticated-user.js';
import { ApiErrorResponses } from '../common/openapi/api-error-responses.decorator.js';
import { FilesService } from './files.service.js';

const fileId = z.uuid('Not a file id.');

@ApiTags('Files')
@ApiBearerAuth()
@ApiCookieAuth()
@Controller('files')
export class FilesController {
  constructor(
    private readonly files: FilesService,
    private readonly disk: StorageDisk,
  ) {}

  @Get(':fileId')
  @Can.Anyone()
  @ApiOperation({
    summary: 'Get a file',
    description:
      'Streams one of the organization’s files, drafts included, for the ' +
      'back office. Images and certificate or document PDFs open in the ' +
      'browser (inline); a link with `download` saves them instead. A file ' +
      'never changes, so browsers may keep it (ETag and a long private cache).',
  })
  @ApiProduces('image/jpeg', 'image/png', 'image/webp', 'application/pdf')
  @ApiOkResponse({
    description: 'The file’s bytes.',
    schema: { type: 'string', format: 'binary' },
  })
  @ApiErrorResponses(400, 401, 404)
  async get(
    @CurrentUser() user: AuthUser,
    @Param('fileId', { schema: fileId }) id: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const file = await this.files.find(user.organizationId, id);
    return serveFile(this.disk, file.storageKey, {
      req,
      res,
      disposition: 'inline',
      filename: file.originalName,
      // Private: one organization's files never sit in a shared cache.
      cacheControl: 'private, max-age=31536000, immutable',
    });
  }
}
