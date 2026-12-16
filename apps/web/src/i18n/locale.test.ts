import { describe, expect, it } from 'vitest';
import { toLocale } from './locale';

describe('toLocale', () => {
  it('reads Italian from the cookie', () => {
    expect(toLocale('it')).toBe('it');
  });

  it('is English for anything else, or nothing', () => {
    expect(toLocale('en')).toBe('en');
    expect(toLocale('fr')).toBe('en');
    expect(toLocale('IT')).toBe('en');
    expect(toLocale(undefined)).toBe('en');
    expect(toLocale(null)).toBe('en');
    expect(toLocale('')).toBe('en');
  });
});
