import { z } from 'zod';
import { countrySchema } from '../catalog/catalog.schemas.js';
import { errorResponseSchema } from '../common/http/error-response.js';
import { pageMetaSchema, pageQueryShape } from '../common/pagination.js';
import { searchTextSchema } from '../common/search.js';
import { certificationStatusSchema } from '../products/certifications/certifications.schemas.js';
import { documentKindSchema } from '../products/documents/documents.schemas.js';
import { passportBriefSchema } from '../products/products.schemas.js';

const count = z.number().int().min(0);

/** GET /products/:id/readiness: the editor's "Ready to publish" card. */
export const publishReadinessSchema = z
  .object({
    ready: z
      .boolean()
      .describe('True when POST /products/{id}/publish would succeed now.'),
    missing: count.describe(
      'How many required checks fail: "3 things needed to publish". ' +
        'Name, SKU, serial number and category are required to save, so they never do.',
    ),
    details: z
      .object({
        ok: z.boolean(),
        missing: z.array(
          z.enum(['description', 'productionDate', 'originCountry']),
        ),
      })
      .describe('Description, production date and country of origin.'),
    coverImage: z.object({ ok: z.boolean() }),
    sustainability: z.object({
      ok: z.boolean(),
      filled: count.describe('How many of the five figures are filled in.'),
    }),
    materials: z
      .object({
        ok: z.boolean(),
        count,
        totalPercent: z.number().meta({ example: 92 }),
      })
      .describe(
        'Optional, but when there are any they must total exactly 100%.',
      ),
    certifications: z
      .object({ count, expired: count })
      .describe('Optional. Expired ones are published too, marked Expired.'),
    documents: z.object({ count }).describe('Optional: up to 3.'),
    galleryImages: z.object({ count }).describe('Optional.'),
  })
  .meta({ id: 'PublishReadiness' });
export type PublishReadiness = z.infer<typeof publishReadinessSchema>;

const fileUrlDescription =
  'Relative to the API’s base URL: /passport/{publicId}/files/{fileId} on a ' +
  'published passport, /files/{fileId} (signed in only) in a preview.';

export const passportFileSchema = z
  .object({
    url: z
      .string()
      .describe(fileUrlDescription)
      .meta({ example: '/files/0b6f1c64-3c1e-4f4a-9a43-6f0d2f6f1a2b' }),
    name: z.string().meta({ example: 'warranty.pdf' }),
    contentType: z.string().meta({ example: 'application/pdf' }),
    sizeBytes: z.number().int().meta({ example: 319_488 }),
  })
  .meta({ id: 'PassportFile' });

export const passportImageSchema = z
  .object({
    url: z.string().describe(fileUrlDescription),
    altText: z.string().nullable(),
  })
  .meta({ id: 'PassportImage' });

const passportOrganizationSchema = z
  .object({
    name: z.string().meta({ example: 'Nordvik Outdoor' }),
    website: z.string().nullable(),
    brandColor: z.string().nullable().meta({ example: '#2F3281' }),
    logo: passportImageSchema.nullable(),
  })
  .describe(
    'As published: a new logo or colour shows once the product is published again.',
  )
  .meta({ id: 'PassportOrganization' });

/**
 * What a passport page shows. The public page shows a published version;
 * the editor's Preview tab shows the saved draft in the same shape.
 */
export const publicPassportSchema = z
  .object({
    preview: z
      .boolean()
      .describe(
        'True for GET /products/{id}/preview: the saved changes, not a published version.',
      ),
    organization: passportOrganizationSchema,
    product: z
      .object({
        name: z.string(),
        sku: z.string(),
        serialNumber: z.string(),
        description: z.string().nullable(),
        category: z.string().meta({ example: 'Apparel' }),
        productionDate: z.iso.date().nullable(),
        originCountry: countrySchema.nullable(),
      })
      .meta({ id: 'PassportProduct' }),
    coverImage: passportImageSchema.nullable(),
    gallery: z.array(passportImageSchema),
    materials: z.array(
      z
        .object({
          name: z.string(),
          percentage: z.number(),
          originCountry: countrySchema.nullable(),
          isRecyclable: z.boolean(),
        })
        .meta({ id: 'PassportMaterial' }),
    ),
    sustainability: z
      .object({
        carbonFootprintKgCo2e: z.number().nullable(),
        waterConsumptionLiters: z.number().nullable(),
        recycledContentPct: z.number().nullable(),
        repairabilityScore: z.number().nullable(),
        isRecyclable: z.boolean().nullable(),
      })
      .nullable()
      .describe('Null when none of the five is filled in (only in a preview).')
      .meta({ id: 'PassportSustainability' }),
    certifications: z.array(
      z
        .object({
          name: z.string(),
          issuingAuthority: z.string(),
          issueDate: z.iso.date(),
          expiryDate: z.iso.date().nullable(),
          status: certificationStatusSchema,
          file: passportFileSchema,
        })
        .meta({ id: 'PassportCertification' }),
    ),
    documents: z
      .array(
        z
          .object({
            kind: documentKindSchema,
            title: z.string(),
            file: passportFileSchema,
          })
          .meta({ id: 'PassportDocument' }),
      )
      .describe('User manual, warranty, technical datasheet: those present.'),
    passport: passportBriefSchema
      .extend({
        createdOn: z.iso
          .date()
          .describe(
            'The day of the first publish where the organization is (its timezone).',
          ),
        qrCode: z
          .string()
          .describe(
            'The QR code (SVG), relative to the API’s base URL: ' +
              '/passport/{publicId}/qr on the public page, /products/{id}/qr ' +
              '(signed in) in a preview.',
          )
          .meta({
            example: '/passport/7c9e6679-7425-40de-944b-e07fc1f90ae7/qr',
          }),
        verification: z
          .object({
            verified: z
              .boolean()
              .describe(
                'The version’s content still hashes to the value saved when it was published.',
              ),
            contentHash: z.string().meta({ example: '3f9a2c1e…' }),
          })
          .nullable()
          .describe('Null in a preview: the saved changes aren’t a version.'),
      })
      .nullable()
      .describe('Null until the first publish (only in a preview).')
      .meta({ id: 'PassportRecord' }),
  })
  .meta({ id: 'PublicPassport' });
export type PublicPassport = z.infer<typeof publicPassportSchema>;

/**
 * The 410 from GET /passport/{publicId} when the passport was withdrawn:
 * enough for the page to say who withdrew it and when.
 */
export const withdrawnPassportErrorSchema = errorResponseSchema
  .extend({
    passport: z.object({
      publicId: z.uuid(),
      withdrawnOn: z.iso
        .date()
        .describe('The day it was withdrawn where the organization is.'),
      organization: passportOrganizationSchema,
    }),
  })
  .meta({ id: 'WithdrawnPassportError' });
export type WithdrawnPassport = z.infer<
  typeof withdrawnPassportErrorSchema
>['passport'];

/** One row of the Passports page. */
export const passportListItemSchema = passportBriefSchema
  .extend({
    withdrawal: z
      .object({
        reason: z
          .enum(['PRODUCT_DELETED', 'UNPUBLISHED'])
          .describe(
            'PRODUCT_DELETED: the product was deleted (restoring it makes the ' +
              'passport active again). UNPUBLISHED: an administrator took it ' +
              'offline (publishing again makes it active).',
          )
          .meta({ id: 'WithdrawalReason' }),
        at: z.iso.datetime(),
      })
      .nullable()
      .describe('Why and when it was withdrawn; null while ACTIVE.'),
    product: z
      .object({
        id: z.uuid(),
        name: z.string().meta({ example: 'Arctic Trail Shell Jacket' }),
        sku: z.string().meta({ example: 'NVK-JKT-2041' }),
        deletedAt: z.iso
          .datetime()
          .nullable()
          .describe('When it was deleted; null while it is live.'),
      })
      .describe(
        'The product as it is now (deleted ones included), which may differ ' +
          'from its published version.',
      ),
    views: z
      .number()
      .int()
      .min(0)
      .describe('QR scans plus direct visits, withdrawn time included.')
      .meta({ example: 1284 }),
  })
  .meta({ id: 'PassportListItem' });
export type PassportListItem = z.infer<typeof passportListItemSchema>;

export const passportListQuerySchema = z
  .object({
    q: searchTextSchema.describe(
      'Words to find, each in the product’s name, SKU or serial number (as for ' +
        'GET /products), or text in the passport ID ("3f2a9c1e").',
    ),
    status: passportBriefSchema.shape.status.optional(),
    ...pageQueryShape,
  })
  .meta({ id: 'PassportListQuery' });
export type PassportListQuery = z.infer<typeof passportListQuerySchema>;

/** All of the organization's passports, whatever the search and status: the tabs. */
export const passportCountsSchema = z
  .object({
    all: count.meta({ example: 8 }),
    active: count.meta({ example: 7 }),
    withdrawn: count.meta({ example: 1 }),
  })
  .meta({ id: 'PassportCounts' });

export const passportListSchema = z
  .object({
    data: z
      .array(passportListItemSchema)
      .describe(
        'One page of the matching passports: active ones first, then ' +
          'withdrawn, each most recently published first.',
      ),
    meta: pageMetaSchema,
    counts: passportCountsSchema,
  })
  .meta({ id: 'PassportList' });
export type PassportList = z.infer<typeof passportListSchema>;

/** One published version of a product's passport, in brief. */
export const passportVersionSummarySchema = z
  .object({
    version: z.number().int().min(1).meta({ example: 2 }),
    publishedAt: z.iso.datetime(),
    publishedBy: z
      .string()
      .describe('The name of the user who published it.')
      .meta({ example: 'Nordvik Admin' }),
    contentHash: z
      .string()
      .regex(/^[0-9a-f]{64}$/)
      .describe('Hex SHA-256 of the version’s content, saved when published.'),
    live: z
      .boolean()
      .describe(
        'The version the public page shows: the latest, while the passport is active.',
      ),
  })
  .meta({ id: 'PassportVersionSummary' });
export type PassportVersionSummary = z.infer<
  typeof passportVersionSummarySchema
>;

/** GET /products/{id}/versions: what was published, and what waits to be. */
export const versionHistorySchema = z
  .object({
    pendingChanges: z
      .object({
        savedAt: z.iso.datetime().describe('The latest save.'),
        savedBy: z
          .string()
          .describe('Who made the latest save.')
          .meta({ example: 'Nordvik Admin' }),
      })
      .nullable()
      .describe(
        'Saved edits the live version doesn’t show yet (the product’s ' +
          'changesPending); null when there are none.',
      ),
    versions: z
      .array(passportVersionSummarySchema)
      .describe('Newest first. Empty until the first publish.'),
  })
  .meta({ id: 'VersionHistory' });
export type VersionHistory = z.infer<typeof versionHistorySchema>;

/** GET /products/{id}/versions/{version}: one version, as its page showed it. */
export const passportVersionSchema = passportVersionSummarySchema
  .extend({
    passport: publicPassportSchema.describe(
      'The version’s content as a passport page shows it. Its passport.version ' +
        'and publishedAt are this version’s; file links are for signed-in users.',
    ),
  })
  .meta({ id: 'PassportVersion' });
export type PassportVersionView = z.infer<typeof passportVersionSchema>;
