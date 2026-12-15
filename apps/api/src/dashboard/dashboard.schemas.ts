import { z } from 'zod';

const count = z.number().int().min(0);
const day = z.iso.date().meta({ example: '2026-12-14' });

export const dashboardSchema = z
  .object({
    timeZone: z
      .string()
      .describe('The organization’s: every day starts at its midnight.')
      .meta({ example: 'Europe/Rome' }),
    products: z.object({
      total: count.describe('Products in the catalogue: deleted ones aren’t.'),
      addedThisMonth: count.describe(
        'Of those, created since the first of this month.',
      ),
    }),
    passports: z.object({
      live: count.describe(
        'Active passports of products in the catalogue: one per published ' +
          'product.',
      ),
      created: count.describe(
        'Every passport ever created, withdrawn ones included: each has ' +
          'its QR code.',
      ),
      withdrawn: count.describe(
        'Created but not live: their product was deleted.',
      ),
    }),
    views: z.object({
      total: count.describe(
        'QR scans and direct visits ever, withdrawn passports’ included.',
      ),
      thisWeek: count.describe('In the last 7 days, today included.'),
      previousWeek: count.describe('In the 7 days before those.'),
      today: count.describe('Since midnight.'),
    }),
    week: z
      .array(z.object({ date: day, qr: count, direct: count }))
      .describe(
        'Scans per day of the last 7, oldest first; the last is today.',
      ),
    topProducts: z
      .array(
        z.object({
          id: z.uuid(),
          name: z.string().meta({ example: 'Arctic Trail Shell Jacket' }),
          views: count.describe('Ever.'),
        }),
      )
      .describe(
        'Up to 10, most viewed ever first. Deleted products are left out.',
      ),
    attention: z.object({
      expiredCertifications: z
        .array(
          z.object({
            id: z.uuid(),
            name: z.string().meta({ example: 'OEKO-TEX Standard 100' }),
            expiryDate: day,
            product: z.object({
              id: z.uuid(),
              name: z.string().meta({ example: 'Arctic Trail Shell Jacket' }),
            }),
          }),
        )
        .describe(
          'Certifications past their expiry date, on products in the ' +
            'catalogue: the most recently expired first.',
        ),
      draftsMissingSustainability: z
        .array(
          z.object({
            id: z.uuid(),
            name: z.string().meta({ example: 'Lofoten Down Parka' }),
          }),
        )
        .describe(
          'Drafts without all five sustainability figures, which ' +
            'publishing needs: by name.',
        ),
    }),
  })
  .meta({ id: 'Dashboard' });
export type Dashboard = z.infer<typeof dashboardSchema>;
