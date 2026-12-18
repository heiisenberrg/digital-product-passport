import { z } from 'zod';
import { fileSummarySchema } from '../../files/files.schemas.js';

export const CERTIFICATION_LIMITS = {
  name: 200,
  issuingAuthority: 200,
} as const;

export const EXPIRY_BEFORE_ISSUE =
  'The expiry date must be on or after the issue date.';

function requiredText(missing: string, max: number) {
  return z
    .string(missing)
    .trim()
    .min(1, missing)
    .max(max, `Use at most ${max} characters.`);
}

const name = requiredText(
  'Enter the certification name.',
  CERTIFICATION_LIMITS.name,
);
const issuingAuthority = requiredText(
  'Enter the issuing authority.',
  CERTIFICATION_LIMITS.issuingAuthority,
);
const issueDate = z.iso.date({
  error: (issue) =>
    issue.input === undefined || issue.input === ''
      ? 'Enter the issue date.'
      : 'Use a date like 2026-06-10.',
});
/** Blank means "doesn't expire". */
const expiryDate = z.preprocess(
  (value) => (value === '' ? null : value),
  z.iso.date('Use a date like 2027-06-09.').nullable(),
);

/**
 * The text fields sent with the PDF (multipart, so all strings). That the
 * expiry is on or after the issue date is checked by the service, against the
 * saved dates when an edit sends only one of them.
 */
export const createCertificationFieldsSchema = z.object({
  name,
  issuingAuthority,
  issueDate,
  expiryDate: expiryDate.optional(),
});
export type CreateCertificationFields = z.infer<
  typeof createCertificationFieldsSchema
>;

/** An edit sends what changed; a new PDF is optional. */
export const updateCertificationFieldsSchema =
  createCertificationFieldsSchema.partial();
export type UpdateCertificationFields = z.infer<
  typeof updateCertificationFieldsSchema
>;

export const certificationStatusSchema = z
  .enum(['valid', 'expired'])
  .describe(
    'Expired once the expiry date has passed where the organization is. ' +
      'An expired certification stays on the passport, marked Expired.',
  )
  .meta({ id: 'CertificationStatus' });
export type CertificationStatus = z.infer<typeof certificationStatusSchema>;

export const certificationSchema = z
  .object({
    id: z.uuid(),
    name: z.string().meta({ example: 'Global Recycled Standard (GRS)' }),
    issuingAuthority: z.string().meta({ example: 'Textile Exchange' }),
    issueDate: z.iso.date().meta({ example: '2026-06-10' }),
    expiryDate: z.iso
      .date()
      .nullable()
      .describe('Null when the certificate doesn’t expire.')
      .meta({ example: '2027-06-09' }),
    status: certificationStatusSchema,
    file: fileSummarySchema.describe('The certificate, a PDF.'),
  })
  .meta({ id: 'Certification' });
export type CertificationView = z.infer<typeof certificationSchema>;

export const certificationListSchema = z
  .object({
    data: z
      .array(certificationSchema)
      .describe('In the order they were added.'),
  })
  .meta({ id: 'CertificationList' });
export type CertificationList = z.infer<typeof certificationListSchema>;

const FIELD_DOCS = {
  name: {
    type: 'string',
    maxLength: CERTIFICATION_LIMITS.name,
    example: 'Global Recycled Standard (GRS)',
  },
  issuingAuthority: {
    type: 'string',
    maxLength: CERTIFICATION_LIMITS.issuingAuthority,
    example: 'Textile Exchange',
  },
  issueDate: { type: 'string', format: 'date', example: '2026-06-10' },
  expiryDate: {
    type: 'string',
    description:
      'YYYY-MM-DD, on or after the issue date (422 otherwise). Blank or left out: it doesn’t expire.',
    example: '2027-06-09',
  },
};

const PDF_DOC = {
  type: 'string',
  format: 'binary',
  description:
    'The certificate: a PDF up to 20 MB. The type is read from the bytes.',
};

/** The multipart body of POST /products/:id/certifications, for the OpenAPI document. */
export const CREATE_CERTIFICATION_BODY_DOC = {
  type: 'object',
  required: ['file', 'name', 'issuingAuthority', 'issueDate'],
  properties: { file: PDF_DOC, ...FIELD_DOCS },
};

/** The multipart body of PATCH /products/:id/certifications/:certificationId. */
export const UPDATE_CERTIFICATION_BODY_DOC = {
  type: 'object',
  properties: {
    file: {
      ...PDF_DOC,
      description: `${PDF_DOC.description} Optional: replaces the current one.`,
    },
    ...FIELD_DOCS,
    expiryDate: {
      ...FIELD_DOCS.expiryDate,
      description:
        'YYYY-MM-DD, on or after the issue date (422 otherwise). Blank: it doesn’t expire. Left out: unchanged.',
    },
  },
};
