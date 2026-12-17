import { describe, expect, it } from 'vitest';
import {
  countOf,
  formatFileSize,
  formatNumber,
  hasAtMostDecimals,
  parseDecimal,
} from './number';

describe('countOf', () => {
  it('puts the noun in the plural except for one', () => {
    expect(countOf(1, 'passport')).toBe('1 passport');
    expect(countOf(0, 'passport')).toBe('0 passports');
    expect(countOf(1284, 'product')).toBe('1,284 products');
  });
});

describe('parseDecimal', () => {
  it('reads a point or a comma as the decimal separator', () => {
    expect(parseDecimal('14.2')).toBe(14.2);
    expect(parseDecimal('14,2')).toBe(14.2);
    expect(parseDecimal(' 86 ')).toBe(86);
    expect(parseDecimal('.5')).toBe(0.5);
  });

  it('treats blank as not entered', () => {
    expect(parseDecimal('')).toBeNull();
    expect(parseDecimal('   ')).toBeNull();
  });

  it('flags text that is not a number', () => {
    expect(parseDecimal('12%')).toBeNaN();
    expect(parseDecimal('1.2.3')).toBeNaN();
    expect(parseDecimal('abc')).toBeNaN();
  });
});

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

describe('formatNumber', () => {
  it('groups thousands and keeps up to two decimals', () => {
    expect(formatNumber(14.2)).toBe('14.2');
    expect(formatNumber(86)).toBe('86');
    expect(formatNumber(1234.5)).toBe('1,234.5');
  });
});

describe('formatFileSize', () => {
  it('shows megabytes with one decimal, smaller files in kilobytes', () => {
    expect(formatFileSize(1_677_721)).toBe('1.6 MB');
    expect(formatFileSize(7_549_747)).toBe('7.2 MB');
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5 MB');
    expect(formatFileSize(421_888)).toBe('412 KB');
    expect(formatFileSize(70)).toBe('1 KB');
  });
});
