import { describe, expect, it } from 'vitest';
import {
  dayIn,
  formatAgo,
  formatDateTimeIn,
  formatTimeIn,
  formatDay,
  formatDayMonth,
  formatLongDate,
  formatLongDay,
  formatScanTime,
  formatShortDate,
  formatDateTime,
  formatSavedAt,
  formatSignIn,
  formatTimeZone,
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

describe('formatDateTime', () => {
  it('writes the short date and a 24-hour time', () => {
    expect(formatDateTime(new Date(2026, 11, 13, 9, 46))).toBe(
      '13 Dec 2026, 09:46',
    );
  });
});

describe('formatSavedAt', () => {
  const now = new Date(2026, 11, 14, 11, 0);

  it('says today or yesterday, lowercase, then the full date', () => {
    expect(formatSavedAt(new Date(2026, 11, 14, 10, 39), now)).toBe(
      'today, 10:39',
    );
    expect(formatSavedAt(new Date(2026, 11, 13, 18, 20), now)).toBe(
      'yesterday, 18:20',
    );
    expect(formatSavedAt(new Date(2026, 10, 19, 14, 20), now)).toBe(
      '19 Nov 2026, 14:20',
    );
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

describe('formatScanTime', () => {
  it('writes the time where the organization is, not the browser', () => {
    const at = new Date('2026-12-13T09:41:00Z');
    expect(formatScanTime(at, 'Europe/Rome')).toBe('13 Dec, 10:41');
    expect(formatScanTime(at, 'Asia/Tokyo')).toBe('13 Dec, 18:41');
    expect(formatScanTime(at, 'America/New_York')).toBe('13 Dec, 04:41');
  });

  it('moves to the next day after local midnight', () => {
    expect(
      formatScanTime(new Date('2026-12-13T23:05:00Z'), 'Europe/Rome'),
    ).toBe('14 Dec, 00:05');
  });
});

describe('formatAgo', () => {
  const now = new Date('2026-12-14T10:00:00Z');
  const before = (ms: number) => new Date(now.getTime() - ms);

  it('counts minutes, hours, then days', () => {
    expect(formatAgo(before(20_000), now)).toBe('just now');
    expect(formatAgo(before(3 * 60_000), now)).toBe('3 min ago');
    expect(formatAgo(before(2 * 3_600_000 + 60_000), now)).toBe('2 h ago');
    expect(formatAgo(before(26 * 3_600_000), now)).toBe('1 day ago');
    expect(formatAgo(before(3 * 86_400_000), now)).toBe('3 days ago');
  });

  it('gives the date after a week', () => {
    expect(formatAgo(new Date(2026, 11, 1, 12), now)).toBe('1 Dec 2026');
  });
});

describe('formatTimeZone', () => {
  it('spells the underscores as spaces', () => {
    expect(formatTimeZone('America/New_York')).toBe('America/New York');
    expect(formatTimeZone('Europe/Rome')).toBe('Europe/Rome');
  });
});

describe('times in the organization’s time zone', () => {
  // 23:30 UTC on 12 December is 00:30 on the 13th in Rome.
  const late = new Date('2026-12-12T23:30:00Z');

  it('writes the day and time where the organization is', () => {
    expect(formatDateTimeIn(late, 'Europe/Rome')).toBe('13 Dec 2026, 00:30');
    expect(formatDateTimeIn(late, 'UTC')).toBe('12 Dec 2026, 23:30');
    expect(formatTimeIn(late, 'Europe/Rome')).toBe('00:30');
  });

  it('tells which calendar day a moment falls on there', () => {
    expect(dayIn(late, 'Europe/Rome')).toBe('2026-12-13');
    expect(dayIn(late, 'America/New_York')).toBe('2026-12-12');
  });

  it('writes September as Sep', () => {
    expect(formatDateTimeIn(new Date('2026-09-14T08:05:00Z'), 'UTC')).toBe(
      '14 Sep 2026, 08:05',
    );
  });
});
