import { z } from 'zod';
import { fileSummarySchema } from '../../files/files.schemas.js';

export const IMAGE_LIMITS = {
  /** Gallery images per product (the cover is extra). */
  gallery: 12,
  altText: 200,
} as const;

/** Blank means "no alt text"; the service saves it as null. */
const altText = z
  .string('Enter text.')
  .trim()
  .max(IMAGE_LIMITS.altText, `Use at most ${IMAGE_LIMITS.altText} characters.`)
  .describe('What the picture shows, for screen readers. Blank for none.')
  .meta({ example: 'Glacier-blue shell jacket, front view' });

const kind = z
  .enum(['cover', 'gallery'], 'Choose cover or gallery.')
  .describe('A new cover replaces the current one; gallery images go last.');

/** The text fields that come with an upload (multipart, so all strings). */
export const uploadImageFieldsSchema = z.object({
  kind,
  altText: altText.optional(),
});
export type UploadImageFields = z.infer<typeof uploadImageFieldsSchema>;

export const updateImageBodySchema = z
  .object({ altText: altText.nullable() })
  .meta({ id: 'UpdateImageRequest' });
export type UpdateImageBody = z.infer<typeof updateImageBodySchema>;

export const reorderImagesBodySchema = z
  .object({
    imageIds: z
      .array(z.uuid('Not an image id.'))
      .max(IMAGE_LIMITS.gallery, 'A gallery has at most 12 images.')
      .describe('Every gallery image, once each, in the new order.'),
  })
  .meta({ id: 'ReorderImagesRequest' });
export type ReorderImagesBody = z.infer<typeof reorderImagesBodySchema>;

export const productImageSchema = z
  .object({
    id: z.uuid(),
    kind: z.enum(['cover', 'gallery']),
    altText: z
      .string()
      .nullable()
      .meta({ example: 'Glacier-blue shell jacket, front view' }),
    file: fileSummarySchema,
  })
  .meta({ id: 'ProductImage' });
export type ProductImageView = z.infer<typeof productImageSchema>;

export const productImagesSchema = z
  .object({
    cover: productImageSchema
      .nullable()
      .describe(
        'Shown in the passport header and the products list. Needed to publish.',
      ),
    gallery: z
      .array(productImageSchema)
      .describe('In display order. Optional, up to 12.'),
  })
  .meta({ id: 'ProductImages' });
export type ProductImagesView = z.infer<typeof productImagesSchema>;

/** The multipart body of POST /products/:id/images, for the OpenAPI document. */
export const UPLOAD_IMAGE_BODY_DOC = {
  type: 'object',
  required: ['file', 'kind'],
  properties: {
    file: {
      type: 'string',
      format: 'binary',
      description:
        'JPEG, PNG or WebP, up to 5 MB. The type is read from the bytes; SVG is refused.',
    },
    kind: {
      type: 'string',
      enum: ['cover', 'gallery'],
      description:
        'A new cover replaces the current one; gallery images go last.',
    },
    altText: {
      type: 'string',
      maxLength: IMAGE_LIMITS.altText,
      description: 'What the picture shows, for screen readers. Optional.',
    },
  },
};
