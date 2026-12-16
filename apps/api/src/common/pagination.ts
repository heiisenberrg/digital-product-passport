import { z } from 'zod';

/** The page sizes the back office offers; the API accepts any size up to the largest. */
export const PAGE_SIZES = [25, 50, 100] as const;
const MAX_PAGE_SIZE = 100;

/** `page` and `pageSize` query parameters, for any paged list. */
export const pageQueryShape = {
  page: z.coerce
    .number('Use a whole number from 1.')
    .int('Use a whole number from 1.')
    .min(1, 'Use a whole number from 1.')
    .default(1)
    .describe('Which page, from 1. A page past the end is empty.'),
  pageSize: z.coerce
    .number('Use a whole number from 1 to 100.')
    .int('Use a whole number from 1 to 100.')
    .min(1, 'Use a whole number from 1 to 100.')
    .max(MAX_PAGE_SIZE, 'Use a whole number from 1 to 100.')
    .default(PAGE_SIZES[0])
    .describe(
      'Rows per page, up to 100. The back office offers 25, 50 and 100.',
    ),
};

/** Where a page sits in the whole list. */
export const pageMetaSchema = z
  .object({
    page: z.number().int().min(1).meta({ example: 1 }),
    pageSize: z.number().int().min(1).meta({ example: 25 }),
    total: z
      .number()
      .int()
      .min(0)
      .describe('Rows matching the search and filters, on all pages.')
      .meta({ example: 7 }),
    totalPages: z
      .number()
      .int()
      .min(0)
      .describe('0 when nothing matches.')
      .meta({ example: 1 }),
  })
  .meta({ id: 'PageMeta' });
export type PageMeta = z.infer<typeof pageMetaSchema>;

export interface PageQuery {
  page: number;
  pageSize: number;
}

export function pageMeta(query: PageQuery, total: number): PageMeta {
  return {
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.ceil(total / query.pageSize),
  };
}

/** The rows to skip before a page. */
export function pageOffset(query: PageQuery): number {
  return (query.page - 1) * query.pageSize;
}
