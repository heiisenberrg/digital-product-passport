/** The page sizes the back office offers (the API accepts up to 100). */
export const PAGE_SIZES = [25, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = PAGE_SIZES[0];

/** What a list's state is read from: the address bar's query. */
export type Params = Pick<URLSearchParams, 'get'>;

/** The value when it's one of the options; undefined otherwise. */
export function oneOf<T extends string>(
  value: string | null,
  options: readonly T[],
): T | undefined {
  return options.find((option) => option === value);
}

/** ?q=, trimmed; '' without one. */
export function searchFrom(params: Params): string {
  return params.get('q')?.trim().slice(0, 100) ?? '';
}

/** ?page=, a whole number from 1; 1 otherwise. */
export function pageFrom(params: Params): number {
  const page = Number(params.get('page'));
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

/** ?rows=, one of the page sizes; 25 otherwise. */
export function pageSizeFrom(params: Params): number {
  const size = Number(params.get('rows'));
  return PAGE_SIZES.find((option) => option === size) ?? DEFAULT_PAGE_SIZE;
}

/** A query string of the values set, leaving out the empty and the defaults. */
export function queryOf(
  values: Record<string, string | number | undefined>,
): URLSearchParams {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(values)) {
    if (value === undefined || value === '') continue;
    if (name === 'page' && value === 1) continue;
    if (name === 'rows' && value === DEFAULT_PAGE_SIZE) continue;
    params.set(name, String(value));
  }
  return params;
}
