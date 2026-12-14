import { describe, expect, it } from 'vitest';
import { formatLongDate, formatShortDate } from './date';

describe('formatLongDate', () => {
  it('writes the weekday, a comma, then day, month and year', () => {
    expect(formatLongDate(new Date(2026, 11, 13))).toBe(
      'Sunday, 13 December 2026',
    );
  });

  it('does not pad single-digit days', () => {
    expect(formatLongDate(new Date(2027, 0, 4))).toBe('Monday, 4 January 2027');
  });
});

describe('formatShortDate', () => {
  it('writes day, three-letter month and year', () => {
    expect(formatShortDate(new Date(2026, 11, 9))).toBe('9 Dec 2026');
  });

  it('writes September as Sep', () => {
    expect(formatShortDate(new Date(2026, 8, 30))).toBe('30 Sep 2026');
  });
});
