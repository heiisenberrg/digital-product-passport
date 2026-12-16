import { z } from 'zod';
import { countrySchema } from '../catalog/catalog.schemas.js';

const count = z.number().int().min(0);
const day = z.iso.date().meta({ example: '2026-12-14' });

/** The periods the Analytics page offers. */
export const PERIODS = ['7', '30', '90'] as const;

export const analyticsQuerySchema = z
  .object({
    days: z
      .enum(PERIODS, 'Choose 7, 30 or 90 days.')
      .default('7')
      .describe('The period: the last 7, 30 or 90 days, today included.'),
    productId: z
      .uuid('Not a product id.')
      .optional()
      .describe(
        'Only this product’s scans: its passport’s, withdrawn or not. 404 ' +
          'when it isn’t one of the organization’s products.',
      ),
  })
  .meta({ id: 'AnalyticsQuery' });
export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>;

export const scanSourceSchema = z
  .enum(['QR', 'DIRECT'])
  .describe('QR: the code was scanned. DIRECT: the page was opened by link.')
  .meta({ id: 'ScanSource' });

const breakdownSchema = z
  .object({
    total: count.describe('Scans in the period: what every share is of.'),
    top: z
      .array(
        z.object({
          value: z.string().meta({ example: 'IT' }),
          label: z
            .string()
            .describe('What to show: a country’s name, else the value.')
            .meta({ example: 'Italy' }),
          count,
        }),
      )
      .describe('The 4 most frequent, most first.'),
    others: z
      .object({
        values: count.describe('How many other values: "19 others".'),
        count: count.describe('Their scans together.'),
      })
      .describe('Everything after the top 4.'),
    unknown: count.describe(
      'Scans that didn’t tell: no such header, or no public address.',
    ),
  })
  .meta({ id: 'Breakdown' });

const latestScanSchema = z
  .object({
    id: z.uuid(),
    occurredAt: z.iso.datetime(),
    source: scanSourceSchema,
    product: z.object({
      id: z.uuid(),
      name: z.string().meta({ example: 'Arctic Trail Shell Jacket' }),
    }),
    country: countrySchema.nullable().describe('Approximate.'),
    browser: z.string().nullable().meta({ example: 'Mobile Safari' }),
    browserVersion: z
      .string()
      .nullable()
      .describe('Major version.')
      .meta({ example: '18' }),
    os: z.string().nullable().meta({ example: 'iOS' }),
    osVersion: z.string().nullable().meta({ example: '18.2' }),
    language: z
      .string()
      .nullable()
      .describe('The browser’s preferred language.')
      .meta({ example: 'it-IT' }),
  })
  .meta({ id: 'LatestScan' });

export const analyticsSchema = z
  .object({
    timeZone: z
      .string()
      .describe('The organization’s: every day starts at its midnight.')
      .meta({ example: 'Europe/Rome' }),
    days: z.union([z.literal(7), z.literal(30), z.literal(90)]),
    product: z
      .object({
        id: z.uuid(),
        name: z.string().meta({ example: 'Arctic Trail Shell Jacket' }),
        sku: z.string().meta({ example: 'NVK-JKT-2041' }),
        serialNumber: z.string().meta({ example: 'SN-000184' }),
      })
      .nullable()
      .describe(
        'With productId, the product every figure is for; null for the ' +
          'whole organization.',
      ),
    scansToday: count.describe('QR scans and direct visits since midnight.'),
    lastScanAt: z.iso
      .datetime()
      .nullable()
      .describe('The latest scan ever; null before the first.'),
    scansThisWeek: count.describe(
      'Always the last 7 days, today included, whatever the period.',
    ),
    scans: count.describe('In the period.'),
    daily: z
      .array(z.object({ date: day, qr: count, direct: count }))
      .describe('One per day of the period, oldest first; the last is today.'),
    dailyAverage: z
      .number()
      .min(0)
      .describe('Scans in the period ÷ its days, to one decimal.')
      .meta({ example: 249.4 }),
    peak: z
      .object({ date: day, scans: count })
      .nullable()
      .describe('The busiest day of the period (the latest, on a tie).'),
    countriesReached: count.describe('Countries seen in the period.'),
    topProducts: z
      .array(
        z.object({
          id: z.uuid(),
          name: z.string(),
          views: count.describe('Scans in the period.'),
        }),
      )
      .describe(
        'Up to 10, most viewed in the period first. Deleted products are ' +
          'left out (their scans still count in every total).',
      ),
    countries: breakdownSchema,
    browsers: breakdownSchema,
    operatingSystems: breakdownSchema,
    languages: breakdownSchema,
    latestScans: z
      .array(latestScanSchema)
      .describe('The 20 most recent, whatever the period.'),
  })
  .meta({ id: 'Analytics' });
export type Analytics = z.infer<typeof analyticsSchema>;
