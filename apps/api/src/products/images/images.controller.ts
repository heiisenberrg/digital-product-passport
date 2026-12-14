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
import { IMAGE_UPLOAD, parseUpload, Upload } from '../../files/uploads.js';
import {
  type ProductImagesView,
  type ProductImageView,
  productImageSchema,
  productImagesSchema,
  type ReorderImagesBody,
  reorderImagesBodySchema,
  type UpdateImageBody,
  updateImageBodySchema,
  UPLOAD_IMAGE_BODY_DOC,
  uploadImageFieldsSchema,
} from './images.schemas.js';
import { ImagesService } from './images.service.js';

const productId = z.uuid('Not a product id.');
const imageId = z.uuid('Not an image id.');

@ApiTags('Products')
@ApiBearerAuth()
@ApiCookieAuth()
@Controller('products/:id/images')
export class ImagesController {
  constructor(private readonly images: ImagesService) {}

  @Get()
  @Can.Anyone()
  @ApiOperation({ summary: 'Get a product’s cover and gallery' })
  @ApiOkResponse({ standardSchema: productImagesSchema })
  @ApiErrorResponses(400, 401, 404)
  list(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
  ): Promise<ProductImagesView> {
    return this.images.list(user.organizationId, id);
  }

  @Post()
  @Can.Anyone()
  @Upload(IMAGE_UPLOAD)
  @ApiOperation({
    summary: 'Upload a cover or gallery image',
    description:
      'multipart/form-data. The type is read from the file’s bytes: JPEG, ' +
      'PNG or WebP (415 otherwise, SVG included), up to 5 MB (413). A new ' +
      'cover replaces the current one, whose file stays for any published ' +
      'passport that shows it. A gallery holds up to 12 images (422).',
  })
  @ApiBody({ schema: UPLOAD_IMAGE_BODY_DOC })
  @ApiCreatedResponse({ standardSchema: productImageSchema })
  @ApiErrorResponses(400, 401, 404, 413, 415, 422)
  add(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
    @UploadedFile() file: StoredUpload | undefined,
    @Body() body: unknown,
  ): Promise<ProductImageView> {
    const { upload, fields } = parseUpload(file, body, uploadImageFieldsSchema);
    return this.images.add(user, id, upload, fields);
  }

  // Before ":imageId", which would otherwise take "order" for an id.
  @Patch('order')
  @Can.Anyone()
  @ApiOperation({
    summary: 'Reorder the gallery',
    description:
      'Send every gallery image once, in the new order (422 if the list ' +
      'doesn’t match the gallery, e.g. it changed in another tab).',
  })
  @ApiOkResponse({ standardSchema: productImagesSchema })
  @ApiErrorResponses(400, 401, 404, 422)
  reorder(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
    @Body({ schema: reorderImagesBodySchema }) body: ReorderImagesBody,
  ): Promise<ProductImagesView> {
    return this.images.reorder(user, id, body);
  }

  @Patch(':imageId')
  @Can.Anyone()
  @ApiOperation({ summary: 'Change an image’s alt text' })
  @ApiOkResponse({ standardSchema: productImageSchema })
  @ApiErrorResponses(400, 401, 404)
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
    @Param('imageId', { schema: imageId }) image: string,
    @Body({ schema: updateImageBodySchema }) body: UpdateImageBody,
  ): Promise<ProductImageView> {
    return this.images.update(user, id, image, body);
  }

  @Delete(':imageId')
  @Can.Anyone()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Remove an image',
    description:
      'The cover or a gallery image. Its file stays for any published ' +
      'passport that shows it.',
  })
  @ApiNoContentResponse({ description: 'Removed.' })
  @ApiErrorResponses(400, 401, 404)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: productId }) id: string,
    @Param('imageId', { schema: imageId }) image: string,
  ): Promise<void> {
    return this.images.remove(user, id, image);
  }
}
