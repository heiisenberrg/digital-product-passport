import { z } from 'zod';

/** A country from the ISO 3166-1 list, for origin pickers. */
export const countrySchema = z
  .object({
    code: z.string().length(2).meta({ example: 'IT' }),
    name: z.string().meta({ example: 'Italy' }),
  })
  .meta({ id: 'Country' });

export const countryListSchema = z
  .object({ data: z.array(countrySchema).describe('Sorted by name.') })
  .meta({ id: 'CountryList' });
export type CountryList = z.infer<typeof countryListSchema>;

export const CATEGORY_NAME_MAX = 60;

/** POST /categories and PATCH /categories/:id. Inner runs of spaces become one. */
export const categoryNameBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Enter a name.')
      .max(CATEGORY_NAME_MAX, `Use ${CATEGORY_NAME_MAX} characters or fewer.`)
      .meta({ example: 'Headwear' }),
  })
  .meta({ id: 'CategoryNameRequest' });
export type CategoryNameBody = z.infer<typeof categoryNameBodySchema>;

export const categorySchema = z
  .object({
    id: z.uuid(),
    name: z.string().meta({ example: 'Footwear' }),
    createdAt: z.iso.datetime(),
    productCount: z
      .number()
      .int()
      .nonnegative()
      .describe('Live products in the category; deleted ones are not counted.'),
    archivedAt: z.iso
      .datetime()
      .nullable()
      .describe(
        'When it was archived; null while it is active. Archived categories ' +
          'are hidden from pickers, and products that use one keep it.',
      ),
  })
  .meta({ id: 'Category' });
export type CategoryView = z.infer<typeof categorySchema>;

export const categoryListSchema = z
  .object({
    data: z
      .array(categorySchema)
      .describe(
        'Active categories first, in the order they were added; ' +
          'then archived ones, most recently archived first.',
      ),
  })
  .meta({ id: 'CategoryList' });
export type CategoryList = z.infer<typeof categoryListSchema>;
