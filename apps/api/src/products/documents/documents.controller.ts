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
  Res,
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
import type { Response } from 'express';
import { z } from 'zod';
import type { AuthUser } from '../../auth/authenticated-user.js';
import { ApiErrorResponses } from '../../common/openapi/api-error-responses.decorator.js';
import { parseUpload, PDF_UPLOAD, Upload } from '../../files/uploads.js';
import {
  type ProductDocumentList,
  productDocumentListSchema,
  productDocumentSchema,
  type ProductDocumentView,
  type UpdateDocumentBody,
  updateDocumentBodySchema,
  UPLOAD_DOCUMENT_BODY_DOC,
  uploadDocumentFieldsSchema,
} from './documents.schemas.js';
import { DocumentsService } from './documents.service.js';

const productId = z.uuid('Not a product id.');
const documentId = z.uuid('Not a document id.');

@ApiTags('Products')
@ApiBearerAuth()
@ApiCookieAuth()
@Controller('products/:id/documents')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get()
  @Can.Anyone()
  @ApiOperation({
    summary: 'List a product’s documents',
    description:
      'User manual, warranty and technical datasheet: at most one of each.',
  })
  @ApiOkResponse({ standardSchema: productDocumentListSchema })
  @ApiErrorResponses(400, 401, 404)
  list(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
  ): Promise<ProductDocumentList> {
    return this.documents.list(user.organizationId, id);
  }

  @Post()
  @Can.Anyone()
  @Upload(PDF_UPLOAD)
  @ApiOperation({
    summary: 'Upload a document',
    description:
      'multipart/form-data. A PDF (read from its bytes; 415 otherwise) up ' +
      'to 20 MB (413). A PDF for a slot that has one replaces it and keeps ' +
      'its title (200, not 201); the old PDF stays for any published ' +
      'passport that links to it.',
  })
  @ApiBody({ schema: UPLOAD_DOCUMENT_BODY_DOC })
  @ApiCreatedResponse({
    description: 'The slot was empty: a new document.',
    standardSchema: productDocumentSchema,
  })
  @ApiOkResponse({
    description: 'The slot had a document: its PDF was replaced.',
    standardSchema: productDocumentSchema,
  })
  @ApiErrorResponses(400, 401, 404, 413, 415)
  async upload(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
    @UploadedFile() file: StoredUpload | undefined,
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ProductDocumentView> {
    const { upload, fields } = parseUpload(
      file,
      body,
      uploadDocumentFieldsSchema,
    );
    const { document, replaced } = await this.documents.upload(
      user,
      id,
      upload,
      fields,
    );
    if (replaced) response.status(HttpStatus.OK);
    return document;
  }

  @Patch(':documentId')
  @Can.Anyone()
  @ApiOperation({ summary: 'Change a document’s title' })
  @ApiOkResponse({ standardSchema: productDocumentSchema })
  @ApiErrorResponses(400, 401, 404)
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
    @Param('documentId', { schema: documentId }) document: string,
    @Body({ schema: updateDocumentBodySchema }) body: UpdateDocumentBody,
  ): Promise<ProductDocumentView> {
    return this.documents.update(user, id, document, body);
  }

  @Delete(':documentId')
  @Can.Anyone()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Remove a document',
    description: 'Its PDF stays for any published passport that links to it.',
  })
  @ApiNoContentResponse({ description: 'Removed.' })
  @ApiErrorResponses(400, 401, 404)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
    @Param('documentId', { schema: documentId }) document: string,
  ): Promise<void> {
    return this.documents.remove(user, id, document);
  }
}
