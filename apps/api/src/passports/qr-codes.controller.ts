import {
  Controller,
  Get,
  Header,
  Param,
  Query,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../auth/authenticated-user.js';
import { PublicThrottlerGuard } from '../common/http/public-throttler.guard.js';
import { ApiErrorResponses } from '../common/openapi/api-error-responses.decorator.js';
import { type QrFile, QrCodesService } from './qr-codes.service.js';

const productId = z.uuid('Not a product id.');
const publicId = z.uuid('Not a passport id.');

const qrQuerySchema = z
  .object({
    format: z
      .enum(['svg', 'png'], 'Choose svg or png.')
      .default('svg')
      .describe('SVG scales for print; PNG is 1024 px square.'),
    download: z
      .stringbool({ error: 'Use true or false.' })
      .default(false)
      .describe(
        'True to save it as a file named after the SKU, with the standard ' +
          'print margin; false to show it on screen.',
      ),
  })
  .meta({ id: 'QrCodeQuery' });
type QrQuery = z.infer<typeof qrQuerySchema>;

const passportQrQuerySchema = z
  .object({
    format: z
      .enum(['svg', 'png'], 'Choose svg or png.')
      .default('svg')
      .describe('SVG for the page; PNG (1024 px square) for documents.'),
  })
  .meta({ id: 'PassportQrCodeQuery' });
type PassportQrQuery = z.infer<typeof passportQrQuerySchema>;

const IMAGE = {
  description: 'The QR code.',
  schema: { type: 'string', format: 'binary' },
} as const;

function send(file: QrFile, download: boolean): StreamableFile {
  return new StreamableFile(file.body, {
    type: file.contentType,
    disposition: download
      ? `attachment; filename="${file.filename}"`
      : 'inline',
  });
}

/**
 * A passport's QR code encodes PUBLIC_BASE_URL/q/{publicId}: GET /q/{publicId}
 * (TrackingController) counts the scan and forwards to the passport page.
 */
@ApiTags('QR codes')
@Controller()
export class QrCodesController {
  constructor(private readonly qrCodes: QrCodesService) {}

  @Get('products/:id/qr')
  @Can.Anyone()
  @ApiBearerAuth()
  @ApiCookieAuth()
  @Header('Cache-Control', 'private, max-age=3600')
  @ApiOperation({
    summary: 'Get a product’s QR code',
    description:
      'The code of its passport, which never changes. 409 until the first ' +
      'publish. A deleted product that was published keeps its code, for ' +
      'its withdrawn passport.',
  })
  @ApiProduces('image/svg+xml', 'image/png')
  @ApiQuery({
    name: 'format',
    required: false,
    enum: ['svg', 'png'],
    description: 'Default svg. SVG scales for print; PNG is 1024 px square.',
  })
  @ApiQuery({
    name: 'download',
    required: false,
    type: Boolean,
    description:
      'Default false. True saves it as "{SKU}-qr.{format}" with the standard print margin.',
  })
  @ApiOkResponse(IMAGE)
  @ApiErrorResponses(400, 401, 404, 409)
  async product(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
    @Query({ schema: qrQuerySchema }) query: QrQuery,
  ): Promise<StreamableFile> {
    const file = await this.qrCodes.forProduct(
      user.organizationId,
      id,
      query.format,
      query.download,
    );
    return send(file, query.download);
  }

  @Get('passport/:publicId/qr')
  @Public()
  @UseGuards(PublicThrottlerGuard)
  @Header('Cache-Control', 'public, max-age=300')
  @ApiOperation({
    summary: 'Get the QR code on a passport page',
    description:
      'An SVG, for "Scan to open this passport", or a PNG for documents ' +
      'that can’t embed SVG, such as the passport’s PDF. 120 requests a ' +
      'minute per client address.',
  })
  @ApiProduces('image/svg+xml', 'image/png')
  @ApiQuery({
    name: 'format',
    required: false,
    enum: ['svg', 'png'],
    description: 'Default svg. PNG is 1024 px square.',
  })
  @ApiOkResponse(IMAGE)
  @ApiErrorResponses(400, 404, 410, 429)
  async passport(
    @Param('publicId', { schema: publicId }) id: string,
    @Query({ schema: passportQrQuerySchema }) query: PassportQrQuery,
  ): Promise<StreamableFile> {
    return send(await this.qrCodes.forPassport(id, query.format), false);
  }
}
