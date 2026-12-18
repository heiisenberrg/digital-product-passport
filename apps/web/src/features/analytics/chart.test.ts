import { describe, expect, it } from 'vitest';
import {
  axisLabels,
  axisTop,
  dayMonthOf,
  shareOf,
  shortWeekdayOf,
  weekdayOf,
} from './chart';

/** The `count` days ending 13 Dec 2026, oldest first. */
function daysTo13Dec(count: number): string[] {
  const end = Date.UTC(2026, 11, 13);
  return Array.from({ length: count }, (_, index) =>
    new Date(end - (count - 1 - index) * 86_400_000).toISOString().slice(0, 10),
  );
}

describe('axisTop', () => {
  it('rounds the busiest day up to four even, round steps', () => {
    expect(axisTop(334)).toBe(400);
    expect(axisTop(164)).toBe(200);
    expect(axisTop(1200)).toBe(2000);
    expect(axisTop(5)).toBe(8);
  });

  it('keeps whole steps for small or no counts', () => {
    expect(axisTop(3)).toBe(4);
    expect(axisTop(1)).toBe(4);
    expect(axisTop(0)).toBe(4);
  });
});

describe('axisLabels', () => {
  it('names every day of a week, today last', () => {
    expect(axisLabels(daysTo13Dec(7), 'en')).toEqual([
      'Mon 7',
      'Tue 8',
      'Wed 9',
      'Thu 10',
      'Fri 11',
      'Sat 12',
      'Today',
    ]);
  });

  it('spreads seven dates evenly over a month', () => {
    expect(axisLabels(daysTo13Dec(30), 'en')).toEqual([
      '14 Nov',
      '19 Nov',
      '24 Nov',
      '29 Nov',
      '3 Dec',
      '8 Dec',
      'Today',
    ]);
  });

  it('spreads seven dates over 90 days', () => {
    const labels = axisLabels(daysTo13Dec(90), 'en');
    expect(labels).toHaveLength(7);
    expect(labels[0]).toBe('15 Sep');
    expect(labels[6]).toBe('Today');
  });
});

describe('weekdayOf and dayMonthOf', () => {
  it('read the calendar day itself', () => {
    expect(weekdayOf('2026-12-12', 'en')).toBe('Saturday');
    expect(dayMonthOf('2026-09-01', 'en')).toBe('1 Sep');
  });
});

describe('shareOf', () => {
  it('rounds to a whole percent, with a sliver shown as <1%', () => {
    expect(shareOf(28, 100)).toBe('28%');
    expect(shareOf(1, 3)).toBe('33%');
    expect(shareOf(1, 400)).toBe('<1%');
    expect(shareOf(0, 10)).toBe('0%');
    expect(shareOf(0, 0)).toBe('0%');
  });
});

describe('in Italian', () => {
  it('names a week’s days, today last', () => {
    expect(axisLabels(daysTo13Dec(7), 'it')).toEqual([
      'lun 7',
      'mar 8',
      'mer 9',
      'gio 10',
      'ven 11',
      'sab 12',
      'Oggi',
    ]);
  });

  it('writes a month’s dates the Italian way', () => {
    expect(axisLabels(daysTo13Dec(30), 'it')).toEqual([
      '14 nov',
      '19 nov',
      '24 nov',
      '29 nov',
      '3 dic',
      '8 dic',
      'Oggi',
    ]);
    expect(dayMonthOf('2026-09-01', 'it')).toBe('1 set');
  });

  it('names weekdays in full or short', () => {
    expect(weekdayOf('2026-12-12', 'it')).toBe('sabato');
    expect(shortWeekdayOf('2026-12-12', 'it')).toBe('sab');
    // English as before.
    expect(shortWeekdayOf('2026-12-12', 'en')).toBe('Sat');
  });
});
