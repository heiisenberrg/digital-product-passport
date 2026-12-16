import {
  containsPattern,
  prefixTsQuery,
  searchTerms,
  startsWithPattern,
} from '../common/search.js';
import { Prisma } from '../generated/prisma/client.js';
import type { ProductListQuery, ProductSort } from './products.schemas.js';

type Order = 'asc' | 'desc';

/** The sorts whose natural first page is the largest values. */
const DESCENDING_BY_DEFAULT: ReadonlySet<ProductSort> = new Set([
  'relevance',
  'updatedAt',
  'views',
]);

/**
 * The sort and order a list query means: relevance with a search, otherwise the
 * most recently edited first. Relevance without a search falls back to updatedAt,
 * since every product would rank the same.
 */
export function effectiveSort(
  query: Pick<ProductListQuery, 'q' | 'sort' | 'order'>,
): { sort: ProductSort; order: Order } {
  const requested = query.sort ?? (query.q ? 'relevance' : 'updatedAt');
  const sort = requested === 'relevance' && !query.q ? 'updatedAt' : requested;
  const order =
    query.order ?? (DESCENDING_BY_DEFAULT.has(sort) ? 'desc' : 'asc');
  return { sort, order };
}

/** The parts of the products list's SQL, over `products p`. */
export interface ProductListSql {
  /** The organization's live products (or deleted ones), filtered and searched. */
  where: Prisma.Sql;
  /** What the order needs joined to `p`: the view counts, for the views sort. */
  joins: Prisma.Sql;
  /** Always ends with the id, so pages never overlap or skip a row. */
  orderBy: Prisma.Sql;
}

export function productListSql(
  organizationId: string,
  query: ProductListQuery,
): ProductListSql {
  const deleted = query.deleted === 'only';
  const conditions: Prisma.Sql[] = [
    Prisma.sql`p.organization_id = ${organizationId}::uuid`,
    deleted
      ? Prisma.sql`p.deleted_at IS NOT NULL`
      : Prisma.sql`p.deleted_at IS NULL`,
  ];
  if (query.status) {
    conditions.push(Prisma.sql`p.status = ${query.status}::product_status`);
  }
  if (query.categoryId) {
    conditions.push(Prisma.sql`p.category_id = ${query.categoryId}::uuid`);
  }
  if (query.originCountry) {
    conditions.push(Prisma.sql`p.origin_country_code = ${query.originCountry}`);
  }
  const search = query.q ? productSearchSql(query.q) : null;
  if (search) conditions.push(search.matches);

  const { sort, order } = effectiveSort(query);
  // The deleted products' natural order: the most recently deleted first.
  const byDeletion = deleted && !query.sort && !query.q;
  return {
    where: Prisma.join(conditions, ' AND '),
    joins: sort === 'views' ? VIEWS_JOIN : Prisma.empty,
    orderBy: byDeletion
      ? Prisma.sql`p.deleted_at ${query.order === 'asc' ? Prisma.sql`ASC` : Prisma.sql`DESC`}, p.id`
      : orderSql(sort, order, search?.rank ?? null),
  };
}

/** Each product's views: the scans of its passport, 0 without one. */
const VIEWS_JOIN = Prisma.sql`
  LEFT JOIN passports pp ON pp.product_id = p.id
  LEFT JOIN LATERAL (
    SELECT count(*) AS views FROM scan_events s WHERE s.passport_id = pp.id
  ) v ON true`;

function orderSql(
  sort: ProductSort,
  order: Order,
  rank: Prisma.Sql | null,
): Prisma.Sql {
  const dir = order === 'asc' ? Prisma.sql`ASC` : Prisma.sql`DESC`;
  switch (sort) {
    case 'relevance':
      // effectiveSort gives relevance only with a search, so rank is set.
      return rank
        ? Prisma.sql`${rank} ${dir}, p.updated_at DESC, p.id`
        : Prisma.sql`p.updated_at DESC, p.id`;
    case 'name':
      return Prisma.sql`lower(p.name) ${dir}, p.id`;
    case 'sku':
      return Prisma.sql`lower(p.sku) ${dir}, lower(p.serial_number) ${dir}, p.id`;
    case 'status':
      return Prisma.sql`p.status ${dir}, lower(p.name) ASC, p.id`;
    case 'views':
      return Prisma.sql`coalesce(v.views, 0) ${dir}, lower(p.name) ASC, p.id`;
    case 'updatedAt':
      return Prisma.sql`p.updated_at ${dir}, lower(p.name) ASC, p.id`;
  }
}

/**
 * What a search matches, and how well. Each word must be found:
 * - as a word, or the start of one, in the name, SKU, serial number or
 *   description (the search_vector column, with its GIN index);
 * - or anywhere in the name, SKU or serial number (the trigram indexes), for
 *   "shell" in "Softshell" or part of a SKU.
 * The description is also searched in English, so "jackets" finds "jacket".
 *
 * Best first: the name, SKU or serial number being the whole search, then
 * starting with it, then containing it, then ts_rank's weights (the name, SKU
 * and serial number count more than the description).
 *
 * Over `products p`; the passports list uses it too.
 */
export function productSearchSql(text: string): {
  matches: Prisma.Sql;
  rank: Prisma.Sql;
} {
  const terms = searchTerms(text);
  const whole = containsPattern(text);
  const start = startsWithPattern(text);
  const exact = text.toLowerCase();
  const closeness = Prisma.sql`(CASE
    WHEN lower(p.name) = ${exact} OR lower(p.sku) = ${exact} OR lower(p.serial_number) = ${exact} THEN 3
    WHEN p.name ILIKE ${start} OR p.sku ILIKE ${start} OR p.serial_number ILIKE ${start} THEN 2
    WHEN p.name ILIKE ${whole} OR p.sku ILIKE ${whole} OR p.serial_number ILIKE ${whole} THEN 1
    ELSE 0 END)`;

  const prefix = prefixTsQuery(text);
  if (!prefix) {
    // No letters or digits ("---"): only the text itself can match.
    return {
      matches: Prisma.sql`(p.name ILIKE ${whole} OR p.sku ILIKE ${whole} OR p.serial_number ILIKE ${whole})`,
      rank: closeness,
    };
  }

  const words = terms.join(' ');
  const english = Prisma.sql`plainto_tsquery('english', ${words})`;
  const eachTerm = terms.map((term) => {
    const inside = containsPattern(term);
    return Prisma.sql`(p.search_vector @@ to_tsquery('simple', ${`${term}:*`})
      OR p.name ILIKE ${inside} OR p.sku ILIKE ${inside} OR p.serial_number ILIKE ${inside})`;
  });
  return {
    matches: Prisma.sql`(p.search_vector @@ ${english} OR (${Prisma.join(eachTerm, ' AND ')}))`,
    rank: Prisma.sql`(${closeness} + ts_rank(p.search_vector, to_tsquery('simple', ${prefix}) || ${english}))`,
  };
}
