import { describe, expect, it } from 'vitest';
import { analyticsHref, readAnalytics, writeAnalytics } from './list-params';

const PRODUCT = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

describe('analytics params', () => {
  it('reads the period and the product from the address bar', () => {
    const params = new URLSearchParams(`days=30&product=${PRODUCT}`);
    expect(readAnalytics(params)).toEqual({ days: '30', productId: PRODUCT });
  });

  it('falls back to the last 7 days and every product', () => {
    const params = new URLSearchParams('days=14&product=jacket');
    expect(readAnalytics(params)).toEqual({ days: '7', productId: undefined });
  });

  it('leaves the defaults out of the address, and reads it back', () => {
    expect(writeAnalytics({ days: '7' }).toString()).toBe('');
    const state = { days: '90' as const, productId: PRODUCT };
    expect(readAnalytics(writeAnalytics(state))).toEqual(state);
  });

  it('links to a product’s analytics, keeping the period', () => {
    expect(analyticsHref({ days: '30', productId: PRODUCT })).toBe(
      `/analytics?days=30&product=${PRODUCT}`,
    );
    expect(analyticsHref({ days: '7' })).toBe('/analytics');
  });
});
