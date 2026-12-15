import { z } from 'zod';
import { countrySchema } from '../catalog/catalog.schemas.js';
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
  'Relative to the API’s base URL. In a preview, served to signed-in users only.';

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
    organization: z
      .object({
        name: z.string().meta({ example: 'Nordvik Outdoor' }),
        website: z.string().nullable(),
        brandColor: z.string().nullable().meta({ example: '#2F3281' }),
        logo: passportImageSchema.nullable(),
      })
      .describe(
        'As published: a new logo or colour shows once the product is published again.',
      )
      .meta({ id: 'PassportOrganization' }),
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
