import { isoDay, toDate, todayIn } from './dates.js';

describe('calendar days', () => {
  it('turns a day into midnight UTC and back', () => {
    const date = toDate('2026-09-14');
    expect(date.toISOString()).toBe('2026-09-14T00:00:00.000Z');
    expect(isoDay(date)).toBe('2026-09-14');
  });

  it('keeps null as null', () => {
    expect(toDate(null)).toBeNull();
    expect(isoDay(null)).toBeNull();
  });
});

describe('todayIn', () => {
  // Late evening of the 13th in UTC: already the 14th in Rome.
  const now = new Date('2026-12-13T23:30:00Z');

  it('gives the date where the organization is', () => {
    expect(todayIn('Europe/Rome', now)).toBe('2026-12-14');
    expect(todayIn('UTC', now)).toBe('2026-12-13');
    expect(todayIn('America/New_York', now)).toBe('2026-12-13');
  });

  it('writes the date as YYYY-MM-DD', () => {
    expect(todayIn('Asia/Tokyo', new Date('2026-01-04T12:00:00Z'))).toBe(
      '2026-01-04',
    );
  });
});
