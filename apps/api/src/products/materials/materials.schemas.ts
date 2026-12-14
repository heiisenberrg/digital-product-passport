import { z } from 'zod';
import { countrySchema } from '../../catalog/catalog.schemas.js';
import { hasAtMostDecimals } from '../../common/validation/decimals.js';

/** Limits, also enforced by CHECK constraints in the materials migration. */
export const MATERIAL_LIMITS = { name: 120, rows: 30 } as const;

const PERCENTAGE_RANGE = 'Use a percentage above 0 and up to 100.';

const materialInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Enter the material name.')
      .max(MATERIAL_LIMITS.name, 'Use 120 characters or fewer.')
      .describe('Shown on the passport exactly as written.')
      .meta({ example: 'Recycled polyamide (face fabric)' }),
    percentage: z
      .number('Enter a percentage.')
      .gt(0, PERCENTAGE_RANGE)
      .lte(100, PERCENTAGE_RANGE)
      .refine((value) => hasAtMostDecimals(value, 2), {
        message: 'Use at most two decimals.',
      })
      .describe('The product’s share made of this material, up to 2 decimals.')
      .meta({ example: 62 }),
    originCountryCode: z
      .string()
      .regex(/^[A-Z]{2}$/, 'Choose a country from the list.')
      .nullable()
      .describe('ISO 3166-1 code from GET /countries.')
      .meta({ example: 'TW' }),
    isRecyclable: z.boolean('Say whether it is recyclable.'),
  })
  .meta({ id: 'MaterialInput' });

/** PUT /products/:id/materials: the whole list, in order. */
export const replaceMaterialsBodySchema = z
  .object({
    materials: z
      .array(materialInputSchema)
      .max(MATERIAL_LIMITS.rows, `Add up to ${MATERIAL_LIMITS.rows} materials.`)
      .describe(
        'Replaces the saved list. Together they can’t total more than 100%. ' +
          'An empty list removes them all.',
      ),
  })
  .meta({ id: 'ReplaceMaterialsRequest' });
export type ReplaceMaterialsBody = z.infer<typeof replaceMaterialsBodySchema>;

export const materialSchema = z
  .object({
    id: z.uuid(),
    name: z.string().meta({ example: 'Recycled polyamide (face fabric)' }),
    percentage: z.number().meta({ example: 62 }),
    originCountry: countrySchema.nullable(),
    isRecyclable: z.boolean(),
  })
  .meta({ id: 'Material' });
export type MaterialView = z.infer<typeof materialSchema>;

export const materialListSchema = z
  .object({ data: z.array(materialSchema).describe('In the editor’s order.') })
  .meta({ id: 'MaterialList' });
export type MaterialList = z.infer<typeof materialListSchema>;
