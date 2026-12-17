import { hasAtMostDecimals } from './decimals.js';

describe('hasAtMostDecimals', () => {
  it('counts decimals without float noise', () => {
    expect(hasAtMostDecimals(12.25, 2)).toBe(true);
    // 0.29 × 100 is 28.999999999999996 in floating point: still two decimals.
    expect(hasAtMostDecimals(0.29, 2)).toBe(true);
    expect(hasAtMostDecimals(12.255, 2)).toBe(false);
    expect(hasAtMostDecimals(8.45, 1)).toBe(false);
  });

  it('accepts two decimals on figures in the billions', () => {
    // Up to the water figure's limit, 9,999,999,999.99.
    expect(hasAtMostDecimals(1234567890.12, 2)).toBe(true);
    expect(hasAtMostDecimals(9999999999.99, 2)).toBe(true);
  });
});
