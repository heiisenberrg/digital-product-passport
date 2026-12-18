import { Controller, Get, Param, Req, Res, UseGuards } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { serveFile, StorageDisk } from '@nestjs/storage';
import { Throttle } from '@nestjs/throttler';
import {
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { PublicThrottlerGuard } from '../common/http/public-throttler.guard.js';
import { ApiErrorResponses } from '../common/openapi/api-error-responses.decorator.js';
import {
  type PublicPassport,
  publicPassportSchema,
  withdrawnPassportErrorSchema,
} from './passports.schemas.js';
import { PublicPassportsService } from './public-passports.service.js';

const publicId = z.uuid('Not a passport id.');
const fileId = z.uuid('Not a file id.');

/**
 * Requests a minute per client address, each route counted on its own
 * (PublicThrottlerGuard). Generous, so no visitor meets them: a page view
 * asks for the passport once (its metadata and body share the answer), its
 * PDF or a change of language once more. A full passport shows up to 14
 * files (cover, 12 gallery images, logo), each kept by the browser for 5
 * minutes. 300 and 1,200 are 5 and 20 a second: about 85 full passports
 * opened fresh every minute from one address, which end-to-end tests and
 * browser checks stay well under, while a script copying every passport is
 * slowed down.
 */
const PAGES_A_MINUTE = 300;
const FILES_A_MINUTE = 1200;

/** What a passport's link and QR code open: no sign-in. */
@ApiTags('Public passports')
@Public()
@UseGuards(PublicThrottlerGuard)
@Controller('passport/:publicId')
export class PublicPassportsController {
  constructor(
    private readonly passports: PublicPassportsService,
    private readonly disk: StorageDisk,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Get a published passport',
    description:
      'The live version, exactly as it was published, for the public page. ' +
      '`passport.verification.verified` is false if the stored version no ' +
      'longer hashes to the value saved when it was published. ' +
      'The `X-Cache` header says whether the cache answered (`hit`) or the ' +
      'database (`miss`). ' +
      `${PAGES_A_MINUTE} requests a minute per client address.`,
  })
  @ApiOkResponse({
    standardSchema: publicPassportSchema,
    headers: {
      'X-Cache': {
        description:
          '`hit`: served from the cache; `miss`: read from the database.',
        schema: { type: 'string', enum: ['hit', 'miss'] },
      },
    },
  })
  @ApiErrorResponses(400, 404, 429)
  @ApiResponse({
    status: 410,
    description:
      'Withdrawn (the product was deleted). `passport` says who withdrew it and when.',
    standardSchema: withdrawnPassportErrorSchema,
  })
  @Throttle({ public: { limit: PAGES_A_MINUTE } })
  async view(
    @Param('publicId', { schema: publicId }) id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<PublicPassport> {
    const { passport, cache } = await this.passports.view(id);
    res.setHeader('X-Cache', cache);
    return passport;
  }

  @Get('files/:fileId')
  @ApiOperation({
    summary: 'Get a file of a published passport',
    description:
      'Only files the live version shows: its images, certificates, ' +
      'documents and the organization’s logo. A withdrawn passport keeps ' +
      'only the logo. ' +
      `${FILES_A_MINUTE} requests a minute per client address, across files.`,
  })
  @ApiProduces('image/jpeg', 'image/png', 'image/webp', 'application/pdf')
  @ApiOkResponse({
    description: 'The file’s bytes.',
    schema: { type: 'string', format: 'binary' },
  })
  @ApiErrorResponses(400, 404, 410, 429)
  @Throttle({ public: { limit: FILES_A_MINUTE } })
  async file(
    @Param('publicId', { schema: publicId }) id: string,
    @Param('fileId', { schema: fileId }) file: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const stored = await this.passports.file(id, file);
    return serveFile(this.disk, stored.storageKey, {
      req,
      res,
      disposition: 'inline',
      filename: stored.originalName,
      // Short: once the product is deleted its files should stop showing soon.
      cacheControl: 'public, max-age=300',
    });
  }
}
