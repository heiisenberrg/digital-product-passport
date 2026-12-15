import { z } from 'zod';
import { countrySchema } from '../catalog/catalog.schemas.js';

/** Column limits, also enforced by CHECK constraints in the products migration. */
export const PRODUCT_LIMITS = {
  name: 120,
  sku: 64,
  serialNumber: 64,
  description: 2000,
} as const;

const tooLong = (max: number) =>
  `Use ${max.toLocaleString('en')} characters or fewer.`;

function requiredText(max: number, emptyMessage: string) {
  return z.string().trim().min(1, emptyMessage).max(max, tooLong(max));
}

const name = requiredText(PRODUCT_LIMITS.name, 'Enter the product name.').meta({
  example: 'Arctic Trail Shell Jacket',
});
const sku = requiredText(PRODUCT_LIMITS.sku, 'Enter the SKU.').meta({
  example: 'NVK-JKT-2041',
});
const serialNumber = requiredText(
  PRODUCT_LIMITS.serialNumber,
  'Enter the serial number.',
).meta({ example: 'NV2041-00087' });
const categoryId = z
  .uuid('Choose a category.')
  .describe('An active category of the organization.');
const description = z
  .string()
  .trim()
  .max(PRODUCT_LIMITS.description, tooLong(PRODUCT_LIMITS.description))
  .nullable()
  .describe(
    'Plain language for consumers. Blank clears it. Needed to publish.',
  );
const productionDate = z.iso
  .date('Use a date like 2026-09-14.')
  .nullable()
  .describe('A calendar day, YYYY-MM-DD. Needed to publish.')
  .meta({ example: '2026-09-14' });
const originCountryCode = z
  .string()
  .regex(/^[A-Z]{2}$/, 'Choose a country from the list.')
  .nullable()
  .describe('ISO 3166-1 code from GET /countries. Needed to publish.')
  .meta({ example: 'PT' });

/** POST /products: what a draft needs to be saved; the rest can follow. */
export const createProductBodySchema = z
  .object({
    name,
    sku,
    serialNumber,
    categoryId,
    description: description.optional(),
    productionDate: productionDate.optional(),
    originCountryCode: originCountryCode.optional(),
  })
  .meta({ id: 'CreateProductRequest' });
export type CreateProductBody = z.infer<typeof createProductBodySchema>;

/** PATCH /products/:id: only the fields sent change; null clears an optional one. */
export const updateProductBodySchema = z
  .object({
    name,
    sku,
    serialNumber,
    categoryId,
    description,
    productionDate,
    originCountryCode,
  })
  .partial()
  .meta({ id: 'UpdateProductRequest' });
export type UpdateProductBody = z.infer<typeof updateProductBodySchema>;

export const productStatusSchema = z
  .enum(['DRAFT', 'PUBLISHED'])
  .describe('DRAFT until the first publish.')
  .meta({ id: 'ProductStatus' });

/** The product's category. A product keeps a category that was archived later. */
export const productCategorySchema = z
  .object({
    id: z.uuid(),
    name: z.string().meta({ example: 'Apparel' }),
    archived: z.boolean(),
  })
  .meta({ id: 'ProductCategory' });

/** The cover image, for a thumbnail: GET /products/:id/images has the rest. */
export const coverImageSchema = z
  .object({
    url: z
      .string()
      .describe('Relative to the API’s base URL, like FileSummary.url.')
      .meta({ example: '/files/0b6f1c64-3c1e-4f4a-9a43-6f0d2f6f1a2b' }),
    altText: z.string().nullable(),
  })
  .meta({ id: 'CoverImage' });

/** A published product's passport, in brief. */
export const passportBriefSchema = z
  .object({
    publicId: z
      .uuid()
      .describe('The passport ID: permanent, in its link and QR code.'),
    url: z
      .string()
      .describe('The public page, PUBLIC_BASE_URL/passport/{publicId}.')
      .meta({
        example:
          'https://dpp.example.com/passport/7c9e6679-7425-40de-944b-e07fc1f90ae7',
      }),
    status: z
      .enum(['ACTIVE', 'WITHDRAWN'])
      .describe('WITHDRAWN once the product is deleted.')
      .meta({ id: 'PassportStatus' }),
    version: z
      .number()
      .int()
      .describe('The latest published version, from 1.')
      .meta({ example: 3 }),
    firstPublishedAt: z.iso.datetime(),
    publishedAt: z.iso
      .datetime()
      .describe('When the latest version was published.'),
  })
  .meta({ id: 'PassportBrief' });
export type PassportBrief = z.infer<typeof passportBriefSchema>;

/** One row of the products list. */
export const productSummarySchema = z
  .object({
    id: z.uuid(),
    name: z.string().meta({ example: 'Arctic Trail Shell Jacket' }),
    sku: z.string().meta({ example: 'NVK-JKT-2041' }),
    serialNumber: z.string().meta({ example: 'NV2041-00087' }),
    status: productStatusSchema,
    category: productCategorySchema,
    originCountry: countrySchema.nullable(),
    coverImage: coverImageSchema
      .nullable()
      .describe('Null until one is uploaded. Needed to publish.'),
    passport: passportBriefSchema
      .nullable()
      .describe(
        'Null until the first publish. Edits made since then aren’t on it ' +
          'until the product is published again.',
      ),
    views: z
      .number()
      .int()
      .min(0)
      .describe(
        'Visits to its passport: QR scans plus direct visits. 0 until the ' +
          'first publish.',
      )
      .meta({ example: 1284 }),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'ProductSummary' });
export type ProductSummary = z.infer<typeof productSummarySchema>;

export const productListSchema = z
  .object({
    data: z
      .array(productSummarySchema)
      .describe('The organization’s products, most recently updated first.'),
  })
  .meta({ id: 'ProductList' });
export type ProductList = z.infer<typeof productListSchema>;

/** A product's general information, as the editor's General tab shows it. */
export const productSchema = productSummarySchema
  .extend({
    description: z.string().nullable(),
    productionDate: z.iso.date().nullable(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'Product' });
export type ProductView = z.infer<typeof productSchema>;
