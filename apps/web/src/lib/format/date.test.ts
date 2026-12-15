import { describe, expect, it } from 'vitest';
import {
  formatDay,
  formatDayMonth,
  formatFullDate,
  formatLongDate,
  formatLongDay,
  formatShortDate,
  formatSignIn,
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

describe('formatSignIn', () => {
  const now = new Date(2026, 11, 13, 21, 30);

  it('writes "Today" and a 24-hour time for today', () => {
    expect(formatSignIn(new Date(2026, 11, 13, 8, 47), now)).toBe(
      'Today, 08:47',
    );
  });

  it('writes "Yesterday" for the day before, also just before midnight', () => {
    expect(formatSignIn(new Date(2026, 11, 12, 23, 59), now)).toBe(
      'Yesterday, 23:59',
    );
  });

  it('writes the date for anything older', () => {
    expect(formatSignIn(new Date(2026, 9, 14, 18, 20), now)).toBe(
      '14 Oct 2026',
    );
  });

  it('crosses month and year boundaries', () => {
    const newYear = new Date(2027, 0, 1, 9, 0);
    expect(formatSignIn(new Date(2026, 11, 31, 18, 20), newYear)).toBe(
      'Yesterday, 18:20',
    );
  });
});

describe('formatLongDay', () => {
  it('writes the month in full, from the text alone', () => {
    expect(formatLongDay('2026-09-14')).toBe('14 September 2026');
    expect(formatLongDay('2027-01-01')).toBe('1 January 2027');
  });
});

describe('formatFullDate', () => {
  it('writes day, full month and year', () => {
    expect(formatFullDate(new Date(2026, 9, 2))).toBe('2 October 2026');
  });
});
