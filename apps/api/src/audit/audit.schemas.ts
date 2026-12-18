import { z } from 'zod';
import { pageMetaSchema, pageQueryShape } from '../common/pagination.js';
import { AuditAction } from '../generated/prisma/enums.js';

export const auditActionSchema = z
  .enum(AuditAction)
  .describe(
    'What was done. Products: PRODUCT_*, MATERIALS_UPDATED, ' +
      'SUSTAINABILITY_UPDATED, IMAGE*, CERTIFICATION_*, DOCUMENT_*. Passports: ' +
      'PASSPORT_*. Users: USER_*, PASSWORD_CHANGED. Sign-ins: SIGNED_IN. ' +
      'Categories: CATEGORY_*. Organization: ORGANIZATION_UPDATED, LOGO_*.',
  )
  .meta({ id: 'AuditAction', example: 'MATERIALS_UPDATED' });
export type AuditActionName = z.infer<typeof auditActionSchema>;

/** The "Action type" filter's groups, each with its actions. */
export const AUDIT_ACTION_TYPES = {
  products: [
    'PRODUCT_CREATED',
    'PRODUCT_UPDATED',
    'PRODUCT_DELETED',
    'PRODUCT_RESTORED',
    'MATERIALS_UPDATED',
    'SUSTAINABILITY_UPDATED',
    'IMAGE_ADDED',
    'IMAGE_REPLACED',
    'IMAGE_UPDATED',
    'IMAGE_REMOVED',
    'IMAGES_REORDERED',
    'CERTIFICATION_ADDED',
    'CERTIFICATION_UPDATED',
    'CERTIFICATION_REMOVED',
    'DOCUMENT_ADDED',
    'DOCUMENT_REPLACED',
    'DOCUMENT_UPDATED',
    'DOCUMENT_REMOVED',
  ],
  passports: ['PASSPORT_PUBLISHED', 'PASSPORT_UNPUBLISHED'],
  users: ['USER_CREATED', 'USER_UPDATED', 'PASSWORD_CHANGED'],
  signIns: ['SIGNED_IN'],
  categories: ['CATEGORY_CREATED', 'CATEGORY_RENAMED', 'CATEGORY_ARCHIVED'],
  organization: ['ORGANIZATION_UPDATED', 'LOGO_UPDATED', 'LOGO_REMOVED'],
} as const satisfies Record<string, readonly AuditActionName[]>;
export type AuditActionType = keyof typeof AUDIT_ACTION_TYPES;

const actionTypes = Object.keys(AUDIT_ACTION_TYPES) as [
  AuditActionType,
  ...AuditActionType[],
];

const day = (what: string) =>
  z.iso
    .date('Use a date like 2026-12-01.')
    .optional()
    .describe(`${what}, in the organization’s time zone.`)
    .meta({ example: '2026-12-01' });

export const auditLogQuerySchema = z
  .object({
    userId: z
      .uuid('Not a user id.')
      .optional()
      .describe('Only what this user did.'),
    type: z
      .enum(
        actionTypes,
        'Choose products, passports, users, signIns, categories or organization.',
      )
      .optional()
      .describe('Only this kind of change (see AuditAction).'),
    changesOnly: z
      .stringbool({ error: 'Use true or false.' })
      .default(false)
      .describe(
        'True to leave out sign-ins: only changes, as the dashboard’s ' +
          'Recent activity shows them.',
      ),
    from: day('From the start of this day'),
    to: day('Up to the end of this day'),
    ...pageQueryShape,
  })
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    path: ['to'],
    message: 'Choose an end date on or after the start date.',
  })
  .meta({ id: 'AuditLogQuery' });
export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;

export const productHistoryQuerySchema = z
  .object(pageQueryShape)
  .meta({ id: 'ProductHistoryQuery' });
export type ProductHistoryQuery = z.infer<typeof productHistoryQuerySchema>;

export const auditChangeSchema = z
  .object({
    field: z.string().meta({ example: 'carbon footprint' }),
    before: z
      .string()
      .nullable()
      .describe('As the back office showed it then. Null: it was added.')
      .meta({ example: '11.6 kg CO₂e' }),
    after: z
      .string()
      .nullable()
      .describe('Null: it was removed.')
      .meta({ example: '10.9 kg CO₂e' }),
  })
  .meta({ id: 'AuditChange' });

const historyEntryShape = {
  id: z.uuid(),
  at: z.iso.datetime().meta({ example: '2026-12-13T09:39:12.000Z' }),
  actor: z.object({
    id: z.uuid(),
    name: z.string().meta({ example: 'Nordvik Admin' }),
  }),
  action: auditActionSchema,
  entity: z
    .object({
      type: z.enum(['product', 'user', 'category', 'organization']),
      id: z.uuid(),
      name: z
        .string()
        .describe('As it was called at the time.')
        .meta({ example: 'Arctic Trail Shell Jacket' }),
      deleted: z
        .boolean()
        .describe('A product deleted since (and not restored). Others: false.'),
    })
    .describe(
      'What the change was about. A product’s sections and passport are the product.',
    ),
  details: z
    .object({
      name: z
        .string()
        .optional()
        .describe(
          'The certification, the document’s slot (“Warranty”) or the image’s file.',
        ),
      version: z
        .number()
        .int()
        .min(1)
        .optional()
        .describe(
          'Passports: the version published, or the one taken offline.',
        ),
      image: z.enum(['cover', 'gallery']).optional(),
      role: z.enum(['ADMIN', 'EDITOR']).optional().describe('USER_CREATED.'),
    })
    .describe('What the sentence names besides the entity.'),
  changes: z
    .array(auditChangeSchema)
    .describe('Changed fields, in the editor’s order. Empty when none apply.'),
  requestId: z
    .string()
    .nullable()
    .describe(
      'The request’s X-Request-Id, for finding it in the server log. Null for ' +
        'entries filled in from data older than the log.',
    ),
};

export const productHistoryEntrySchema = z
  .object(historyEntryShape)
  .meta({ id: 'ProductHistoryEntry' });
export type ProductHistoryEntry = z.infer<typeof productHistoryEntrySchema>;

export const auditLogEntrySchema = z
  .object({
    ...historyEntryShape,
    ipAddress: z
      .string()
      .nullable()
      .describe('Where the request came from.')
      .meta({ example: '93.44.18.201' }),
  })
  .meta({ id: 'AuditLogEntry' });
export type AuditLogEntry = z.infer<typeof auditLogEntrySchema>;

const timeZone = z
  .string()
  .describe('The organization’s: show times in it.')
  .meta({ example: 'Europe/Rome' });

export const auditLogSchema = z
  .object({
    data: z.array(auditLogEntrySchema).describe('Newest first.'),
    meta: pageMetaSchema,
    timeZone,
  })
  .meta({ id: 'AuditLog' });
export type AuditLogPage = z.infer<typeof auditLogSchema>;

export const productHistorySchema = z
  .object({
    data: z.array(productHistoryEntrySchema).describe('Newest first.'),
    meta: pageMetaSchema,
    timeZone,
  })
  .meta({ id: 'ProductHistory' });
export type ProductHistory = z.infer<typeof productHistorySchema>;
