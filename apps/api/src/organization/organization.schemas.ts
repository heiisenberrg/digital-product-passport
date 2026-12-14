import { z } from 'zod';
import { fileSummarySchema } from '../files/files.schemas.js';

/** The database allows the same (organization_logo migration). */
export const ORGANIZATION_LIMITS = { name: 120, website: 255 } as const;

/**
 * An IANA time zone name this runtime knows: "Europe/Rome", "UTC",
 * "Asia/Kolkata". Offsets such as "+05:00" are refused even though Intl takes
 * them: Postgres reads their sign the POSIX way, the wrong way round.
 * The name is kept as sent, not canonicalised: Node calls Asia/Kolkata
 * "Asia/Calcutta", and the editor's list would no longer find it.
 */
export function isTimeZone(value: string): boolean {
  if (!/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)*$/.test(value)) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
  } catch {
    return false;
  }
  return true;
}

/** "" and blanks mean "none": the editor sends what's in the field. */
const blankToNull = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? null : value;

/** PATCH /organization. Send only what changes; an empty value clears website and brand colour. */
export const updateOrganizationBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Enter the organization’s name.')
      .max(
        ORGANIZATION_LIMITS.name,
        `Use ${ORGANIZATION_LIMITS.name} characters or fewer.`,
      )
      .meta({ example: 'Nordvik Outdoor' }),
    website: z
      .preprocess(
        blankToNull,
        z
          .string()
          .trim()
          .max(
            ORGANIZATION_LIMITS.website,
            // Too long says so alone, not "too long" and "not an address".
            {
              error: `Use ${ORGANIZATION_LIMITS.website} characters or fewer.`,
              abort: true,
            },
          )
          .refine(
            (url) => /^https?:\/\/\S+$/.test(url) && URL.canParse(url),
            'Use a web address like https://nordvik.example.',
          )
          .nullable(),
      )
      .describe('http or https. Empty or null removes it.')
      .meta({ example: 'https://nordvik.example' }),
    brandColor: z
      .preprocess(
        blankToNull,
        z
          .string()
          .trim()
          .regex(/^#[0-9A-Fa-f]{6}$/, 'Use a colour like #2F3281.')
          .transform((colour) => colour.toUpperCase())
          .nullable(),
      )
      .describe('"#RRGGBB", stored in capitals. Empty or null removes it.')
      .meta({ example: '#2F3281' }),
    timezone: z
      .string()
      .trim()
      .refine(isTimeZone, 'Choose a time zone from the list.')
      .describe(
        'An IANA name. Analytics days start at midnight here, and ' +
          'certifications expire by its calendar.',
      )
      .meta({ example: 'Europe/Rome' }),
  })
  .partial()
  .meta({ id: 'UpdateOrganizationRequest' });
export type UpdateOrganizationBody = z.infer<
  typeof updateOrganizationBodySchema
>;

export const organizationSchema = z
  .object({
    id: z.uuid(),
    name: z.string().meta({ example: 'Nordvik Outdoor' }),
    slug: z
      .string()
      .describe('Set when the organization was created; not editable.')
      .meta({ example: 'nordvik-outdoor' }),
    website: z.string().nullable().meta({ example: 'https://nordvik.example' }),
    brandColor: z
      .string()
      .nullable()
      .describe('Used on public passports.')
      .meta({ example: '#2F3281' }),
    timezone: z.string().meta({ example: 'Europe/Rome' }),
    logo: fileSummarySchema
      .nullable()
      .describe('Shown on public passports. Null when there is none.'),
    publicBaseUrl: z
      .string()
      .describe(
        'Where public passports live; passport links and QR codes start ' +
          'with it. Set by the deployment (PUBLIC_BASE_URL), not editable.',
      )
      .meta({ example: 'https://dpp.example.com' }),
  })
  .meta({ id: 'Organization' });
export type OrganizationView = z.infer<typeof organizationSchema>;

/** The multipart body of POST /organization/logo, for the OpenAPI document. */
export const UPLOAD_LOGO_BODY_DOC = {
  type: 'object',
  required: ['file'],
  properties: {
    file: {
      type: 'string',
      format: 'binary',
      description:
        'A JPEG, PNG or WebP image up to 5 MB. The type is read from the bytes.',
    },
  },
};
