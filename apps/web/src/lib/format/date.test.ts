import { describe, expect, it } from 'vitest';
import {
  formatDay,
  formatDayMonth,
  formatLongDate,
  formatShortDate,
} from './date';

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

describe('formatDayMonth', () => {
  const now = new Date(2026, 11, 13);

  it('leaves out the year for a date this year', () => {
    expect(formatDayMonth(new Date(2026, 11, 11), now)).toBe('11 Dec');
  });

  it('adds the year for an older date', () => {
    expect(formatDayMonth(new Date(2025, 2, 4), now)).toBe('4 Mar 2025');
  });
});

describe('formatDay', () => {
  it('writes an API day as day, short month and year', () => {
    expect(formatDay('2026-03-02')).toBe('2 Mar 2026');
    expect(formatDay('2027-09-30')).toBe('30 Sep 2027');
  });
});
