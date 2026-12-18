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
  UploadedFile,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { StoredUpload } from '@nestjs/storage';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../../auth/authenticated-user.js';
import { ApiErrorResponses } from '../../common/openapi/api-error-responses.decorator.js';
import {
  parseOptionalUpload,
  parseUpload,
  PDF_UPLOAD,
  Upload,
} from '../../files/uploads.js';
import {
  CREATE_CERTIFICATION_BODY_DOC,
  type CertificationList,
  certificationListSchema,
  certificationSchema,
  type CertificationView,
  createCertificationFieldsSchema,
  UPDATE_CERTIFICATION_BODY_DOC,
  updateCertificationFieldsSchema,
} from './certifications.schemas.js';
import { CertificationsService } from './certifications.service.js';

const productId = z.uuid('Not a product id.');
const certificationId = z.uuid('Not a certification id.');

@ApiTags('Products')
@ApiBearerAuth()
@ApiCookieAuth()
@Controller('products/:id/certifications')
export class CertificationsController {
  constructor(private readonly certifications: CertificationsService) {}

  @Get()
  @Can.Anyone()
  @ApiOperation({ summary: 'List a product’s certifications' })
  @ApiOkResponse({ standardSchema: certificationListSchema })
  @ApiErrorResponses(400, 401, 404)
  list(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
  ): Promise<CertificationList> {
    return this.certifications.list(user.organizationId, id);
  }

  @Post()
  @Can.Anyone()
  @Upload(PDF_UPLOAD)
  @ApiOperation({
    summary: 'Add a certification with its PDF',
    description:
      'multipart/form-data. The certificate must be a PDF (read from its ' +
      'bytes; 415 otherwise) up to 20 MB (413). The expiry date, if any, ' +
      'must be on or after the issue date (422).',
  })
  @ApiBody({ schema: CREATE_CERTIFICATION_BODY_DOC })
  @ApiCreatedResponse({ standardSchema: certificationSchema })
  @ApiErrorResponses(400, 401, 404, 413, 415, 422)
  add(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
    @UploadedFile() file: StoredUpload | undefined,
    @Body() body: unknown,
  ): Promise<CertificationView> {
    const { upload, fields } = parseUpload(
      file,
      body,
      createCertificationFieldsSchema,
    );
    return this.certifications.add(user, id, upload, fields);
  }

  @Patch(':certificationId')
  @Can.Anyone()
  @Upload(PDF_UPLOAD)
  @ApiOperation({
    summary: 'Edit a certification',
    description:
      'multipart/form-data. Send the fields that change and, to replace ' +
      'the certificate, a new PDF. The old PDF stays for any published ' +
      'passport that links to it.',
  })
  @ApiBody({ schema: UPDATE_CERTIFICATION_BODY_DOC })
  @ApiOkResponse({ standardSchema: certificationSchema })
  @ApiErrorResponses(400, 401, 404, 413, 415, 422)
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
    @Param('certificationId', { schema: certificationId })
    certification: string,
    @UploadedFile() file: StoredUpload | undefined,
    @Body() body: unknown,
  ): Promise<CertificationView> {
    const { upload, fields } = parseOptionalUpload(
      file,
      body,
      updateCertificationFieldsSchema,
    );
    return this.certifications.update(user, id, certification, upload, fields);
  }

  @Delete(':certificationId')
  @Can.Anyone()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Remove a certification',
    description: 'Its PDF stays for any published passport that links to it.',
  })
  @ApiNoContentResponse({ description: 'Removed.' })
  @ApiErrorResponses(400, 401, 404)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
    @Param('certificationId', { schema: certificationId })
    certification: string,
  ): Promise<void> {
    return this.certifications.remove(user, id, certification);
  }
}
