import {
  oneOf,
  pageFrom,
  pageSizeFrom,
  type Params,
  queryOf,
  searchFrom,
} from '@/lib/search/list-params';
import type { ProductListQuery, ProductSort, ProductStatus } from './api';

const SORTS = [
  'relevance',
  'updatedAt',
  'name',
  'sku',
  'status',
  'views',
] as const satisfies readonly ProductSort[];
const STATUSES = [
  'DRAFT',
  'PUBLISHED',
] as const satisfies readonly ProductStatus[];
const ORDERS = ['asc', 'desc'] as const;
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const COUNTRY = /^[A-Z]{2}$/;

/** The Products page's search, filters, order and page. */
export interface ProductListState {
  q: string;
  status?: ProductStatus;
  categoryId?: string;
  originCountry?: string;
  sort?: ProductSort;
  order?: 'asc' | 'desc';
  page: number;
  pageSize: number;
}

/**
 * From the address bar:
 * ?q=shell&status=PUBLISHED&category=…&country=PT&sort=name&order=desc&page=2&rows=50.
 * Anything the API wouldn't take is left out, so an edited link still works.
 */
export function readProductList(params: Params): ProductListState {
  const category = params.get('category');
  const country = params.get('country');
  return {
    q: searchFrom(params),
    status: oneOf(params.get('status'), STATUSES),
    categoryId: category && UUID.test(category) ? category : undefined,
    originCountry: country && COUNTRY.test(country) ? country : undefined,
    sort: oneOf(params.get('sort'), SORTS),
    order: oneOf(params.get('order'), ORDERS),
    page: pageFrom(params),
    pageSize: pageSizeFrom(params),
  };
}

export function writeProductList(state: ProductListState): URLSearchParams {
  return queryOf({
    q: state.q,
    status: state.status,
    category: state.categoryId,
    country: state.originCountry,
    sort: state.sort,
    order: state.order,
    page: state.page,
    rows: state.pageSize,
  });
}

/** The API query for this state. */
export function productQuery(state: ProductListState): ProductListQuery {
  return {
    q: state.q || undefined,
    status: state.status,
    categoryId: state.categoryId,
    originCountry: state.originCountry,
    sort: state.sort,
    order: state.order,
    page: state.page,
    pageSize: state.pageSize,
  };
}

export function hasFilters(state: ProductListState): boolean {
  return Boolean(state.status || state.categoryId || state.originCountry);
}

/** The Products page searching for this: the header search's "Search all products". */
export function productSearchHref(q: string): string {
  const query = writeProductList({ q, page: 1, pageSize: 25 }).toString();
  return query ? `/products?${query}` : '/products';
}
