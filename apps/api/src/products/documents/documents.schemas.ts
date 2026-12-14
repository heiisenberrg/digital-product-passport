import { z } from 'zod';
import { fileSummarySchema } from '../../files/files.schemas.js';

export const DOCUMENT_LIMITS = { title: 120 } as const;

/** The passport's three download slots, in the order it shows them. */
export const DOCUMENT_KINDS = [
  'user_manual',
  'warranty',
  'technical_datasheet',
] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

/** The slot's name, which a new document takes as its title. */
export const DEFAULT_TITLES: Record<DocumentKind, string> = {
  user_manual: 'User manual',
  warranty: 'Warranty',
  technical_datasheet: 'Technical datasheet',
};

export const documentKindSchema = z
  .enum(DOCUMENT_KINDS, 'Choose user_manual, warranty or technical_datasheet.')
  .meta({ id: 'DocumentKind' });

const title = z
  .string('Enter a title.')
  .trim()
  .min(1, 'Enter a title.')
  .max(
    DOCUMENT_LIMITS.title,
    `Use at most ${DOCUMENT_LIMITS.title} characters.`,
  )
  .meta({ example: 'Warranty · 5 years' });

/** The text fields sent with the PDF (multipart, so all strings). */
export const uploadDocumentFieldsSchema = z.object({
  kind: documentKindSchema,
  title: title.optional(),
});
export type UploadDocumentFields = z.infer<typeof uploadDocumentFieldsSchema>;

export const updateDocumentBodySchema = z
  .object({ title: title.describe('Shown on the passport’s download link.') })
  .meta({ id: 'UpdateDocumentRequest' });
export type UpdateDocumentBody = z.infer<typeof updateDocumentBodySchema>;

export const productDocumentSchema = z
  .object({
    id: z.uuid(),
    kind: documentKindSchema,
    title: z.string().meta({ example: 'Warranty · 5 years' }),
    file: fileSummarySchema.describe('The document, a PDF.'),
  })
  .meta({ id: 'ProductDocument' });
export type ProductDocumentView = z.infer<typeof productDocumentSchema>;

export const productDocumentListSchema = z
  .object({
    data: z
      .array(productDocumentSchema)
      .describe(
        'The slots that have a PDF, in the passport’s order: user manual, warranty, technical datasheet.',
      ),
  })
  .meta({ id: 'ProductDocumentList' });
export type ProductDocumentList = z.infer<typeof productDocumentListSchema>;

/** The multipart body of POST /products/:id/documents, for the OpenAPI document. */
export const UPLOAD_DOCUMENT_BODY_DOC = {
  type: 'object',
  required: ['file', 'kind'],
  properties: {
    file: {
      type: 'string',
      format: 'binary',
      description: 'A PDF up to 20 MB. The type is read from the bytes.',
    },
    kind: {
      type: 'string',
      enum: [...DOCUMENT_KINDS],
      description:
        'The slot. A PDF for a slot that has one replaces it, keeping its title.',
    },
    title: {
      type: 'string',
      maxLength: DOCUMENT_LIMITS.title,
      description:
        'Optional. A new document is titled after its slot ("Warranty") unless one is sent.',
    },
  },
};
