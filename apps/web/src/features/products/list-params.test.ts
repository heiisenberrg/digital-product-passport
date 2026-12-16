import { describe, expect, it } from 'vitest';
import {
  productQuery,
  productSearchHref,
  readProductList,
  writeProductList,
} from './list-params';

const CATEGORY = '0b6f1f63-3c7e-4f53-9a51-7f3c1c9d2e10';

describe('the products list in the address bar', () => {
  it('reads what was set and defaults the rest', () => {
    const state = readProductList(
      new URLSearchParams(
        `q=%20shell%20&status=PUBLISHED&category=${CATEGORY}&country=PT&sort=name&order=desc&page=2&rows=50`,
      ),
    );
    expect(state).toEqual({
      q: 'shell',
      status: 'PUBLISHED',
      categoryId: CATEGORY,
      originCountry: 'PT',
      sort: 'name',
      order: 'desc',
      page: 2,
      pageSize: 50,
    });
    expect(readProductList(new URLSearchParams())).toEqual({
      q: '',
      page: 1,
      pageSize: 25,
    });
  });

  it('leaves out what the API would refuse', () => {
    expect(
      readProductList(
        new URLSearchParams(
          'status=LIVE&category=apparel&country=pt&sort=price&order=up&page=0&rows=30',
        ),
      ),
    ).toEqual({ q: '', page: 1, pageSize: 25 });
  });

  it('writes only what differs from the defaults, and reads it back', () => {
    const state = {
      q: 'fjell',
      categoryId: CATEGORY,
      sort: 'views' as const,
      page: 1,
      pageSize: 25,
    };
    const written = writeProductList(state);
    expect(written.toString()).toBe(`q=fjell&category=${CATEGORY}&sort=views`);
    expect(readProductList(written)).toEqual(state);
  });

  it('asks the API without an empty search', () => {
    expect(productQuery({ q: '', page: 3, pageSize: 100 })).toEqual({
      q: undefined,
      status: undefined,
      categoryId: undefined,
      originCountry: undefined,
      sort: undefined,
      order: undefined,
      page: 3,
      pageSize: 100,
    });
  });

  it('links to a search', () => {
    expect(productSearchHref('trail tent')).toBe('/products?q=trail+tent');
    expect(productSearchHref('')).toBe('/products');
  });
});
