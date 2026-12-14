import { z } from 'zod';
import { hasAtMostDecimals } from '../../common/validation/decimals.js';

/** A figure saved as numeric(precision, places): 0 or more, below `limit`. */
function figure(limit: number, places: number, rangeMessage: string) {
  return z
    .number('Enter a number.')
    .min(0, rangeMessage)
    .max(limit, rangeMessage)
    .refine((value) => hasAtMostDecimals(value, places), {
      message:
        places === 1
          ? 'Use one decimal at most, like 8.4.'
          : 'Use at most two decimals.',
    })
    .nullable();
}

const fields = {
  carbonFootprintKgCo2e: figure(
    99_999_999.99,
    2,
    'Use a number from 0 to 99,999,999.99.',
  )
    .describe('kg CO₂e over the product’s life.')
    .meta({ example: 14.2 }),
  waterConsumptionLiters: figure(
    9_999_999_999.99,
    2,
    'Use a number from 0 to 9,999,999,999.99.',
  )
    .describe('Litres used to make the product.')
    .meta({ example: 86 }),
  recycledContentPct: figure(100, 2, 'Use a percentage from 0 to 100.')
    .describe('Share of recycled material, 0–100.')
    .meta({ example: 76 }),
  repairabilityScore: figure(10, 1, 'Use a score from 0 to 10.')
    .describe('0–10, one decimal.')
    .meta({ example: 8.4 }),
  isRecyclable: z.boolean('Choose Yes or No.').nullable(),
};

/**
 * PUT /products/:id/sustainability: all five figures, null for one not known
 * yet. A draft can save some of them; publishing needs all five.
 */
export const saveSustainabilityBodySchema = z
  .object(fields)
  .meta({ id: 'SaveSustainabilityRequest' });
export type SaveSustainabilityBody = z.infer<
  typeof saveSustainabilityBodySchema
>;

/** All null until the first save. */
export const sustainabilitySchema = z
  .object({
    carbonFootprintKgCo2e: z.number().nullable().meta({ example: 14.2 }),
    waterConsumptionLiters: z.number().nullable().meta({ example: 86 }),
    recycledContentPct: z.number().nullable().meta({ example: 76 }),
    repairabilityScore: z.number().nullable().meta({ example: 8.4 }),
    isRecyclable: z.boolean().nullable(),
  })
  .meta({ id: 'Sustainability' });
export type SustainabilityView = z.infer<typeof sustainabilitySchema>;
