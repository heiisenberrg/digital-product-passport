import { describe, expect, it } from 'vitest';
import { weekChange } from '@/features/dashboard/figures';
import {
  formatAgo,
  formatDateTime,
  formatDateTimeIn,
  formatDay,
  formatDayMonth,
  formatLongDate,
  formatLongDay,
  formatSavedAt,
  formatScanTime,
  formatShortDate,
  formatSignIn,
  formatTimeIn,
  formatTimeZone,
} from '@/lib/format/date';
import { formatFileSize, formatNumber } from '@/lib/format/number';
import { formatsFor } from './format';

const now = new Date(2026, 11, 15, 11, 0);
const at = new Date('2026-12-13T09:41:00Z');

describe('formatsFor("en")', () => {
  const en = formatsFor('en');

  it('writes exactly what the English functions write', () => {
    const dates = [
      new Date(2026, 11, 15, 10, 39),
      new Date(2026, 11, 14, 18, 20),
      new Date(2026, 8, 30, 9, 46),
      new Date(2025, 2, 4, 14, 20),
    ];
    for (const date of dates) {
      expect(en.longDate(date)).toBe(formatLongDate(date));
      expect(en.shortDate(date)).toBe(formatShortDate(date));
      expect(en.dayMonth(date, now)).toBe(formatDayMonth(date, now));
      expect(en.signIn(date, now)).toBe(formatSignIn(date, now));
      expect(en.dateTime(date)).toBe(formatDateTime(date));
      expect(en.savedAt(date, now)).toBe(formatSavedAt(date, now));
      expect(en.ago(date, now)).toBe(formatAgo(date, now));
    }
    expect(en.day('2026-09-30')).toBe(formatDay('2026-09-30'));
    expect(en.longDay('2026-09-14')).toBe(formatLongDay('2026-09-14'));
    expect(en.scanTime(at, 'Europe/Rome')).toBe(
      formatScanTime(at, 'Europe/Rome'),
    );
    expect(en.timeIn(at, 'Asia/Tokyo')).toBe(formatTimeIn(at, 'Asia/Tokyo'));
    expect(en.dateTimeIn(at, 'Europe/Rome')).toBe(
      formatDateTimeIn(at, 'Europe/Rome'),
    );
    expect(en.timeZone('America/New_York')).toBe(
      formatTimeZone('America/New_York'),
    );
    expect(en.number(1234.5)).toBe(formatNumber(1234.5));
    expect(en.fileSize(1_677_721)).toBe(formatFileSize(1_677_721));
    expect(en.fileSize(421_888)).toBe(formatFileSize(421_888));
    expect(en.weekChange(1746, 1475)).toBe(weekChange(1746, 1475));
    expect(en.weekChange(12, 0)).toBe(weekChange(12, 0));
  });

  it('keeps the country name the API sent', () => {
    expect(en.country({ code: 'PT', name: 'Portugal' })).toBe('Portugal');
  });
});

describe('formatsFor("it")', () => {
  const italian = formatsFor('it');

  it('writes dates the Italian way', () => {
    expect(italian.longDate(new Date(2026, 11, 15))).toBe(
      'martedì 15 dicembre 2026',
    );
    expect(italian.shortDate(new Date(2026, 11, 9))).toBe('9 dic 2026');
    expect(italian.day('2026-03-02')).toBe('2 mar 2026');
    expect(italian.longDay('2026-09-14')).toBe('14 settembre 2026');
    expect(italian.dayMonth(new Date(2026, 11, 11), now)).toBe('11 dic');
    expect(italian.dayMonth(new Date(2025, 2, 4), now)).toBe('4 mar 2025');
    expect(italian.dateTime(new Date(2026, 11, 13, 9, 46))).toBe(
      '13 dic 2026, 09:46',
    );
  });

  it('says today and yesterday in Italian', () => {
    expect(italian.signIn(new Date(2026, 11, 15, 8, 47), now)).toBe(
      'Oggi, 08:47',
    );
    expect(italian.signIn(new Date(2026, 11, 14, 18, 20), now)).toBe(
      'Ieri, 18:20',
    );
    expect(italian.signIn(new Date(2026, 9, 14, 18, 20), now)).toBe(
      '14 ott 2026',
    );
    expect(italian.savedAt(new Date(2026, 11, 15, 10, 39), now)).toBe(
      'oggi, 10:39',
    );
    expect(italian.savedAt(new Date(2026, 11, 14, 18, 20), now)).toBe(
      'ieri, 18:20',
    );
    expect(italian.savedAt(new Date(2026, 10, 19, 14, 20), now)).toBe(
      '19 nov 2026, 14:20',
    );
  });

  it('writes moments where the organization is', () => {
    expect(italian.scanTime(at, 'Europe/Rome')).toBe('13 dic, 10:41');
    expect(italian.timeIn(at, 'Europe/Rome')).toBe('10:41');
    expect(italian.dateTimeIn(at, 'Asia/Tokyo')).toBe('13 dic 2026, 18:41');
  });

  it('counts how long ago in Italian', () => {
    const before = (ms: number) => new Date(now.getTime() - ms);
    expect(italian.ago(before(20_000), now)).toBe('proprio ora');
    expect(italian.ago(before(3 * 60_000), now)).toBe('3 min fa');
    expect(italian.ago(before(3_600_000), now)).toBe('1 ora fa');
    expect(italian.ago(before(2 * 3_600_000), now)).toBe('2 ore fa');
    expect(italian.ago(before(24 * 3_600_000), now)).toBe('1 giorno fa');
    expect(italian.ago(before(3 * 24 * 3_600_000), now)).toBe('3 giorni fa');
    expect(italian.ago(new Date(2026, 10, 19), now)).toBe('19 nov 2026');
  });

  it('writes numbers with a decimal comma and a thousands point', () => {
    expect(italian.number(14.2)).toBe('14,2');
    expect(italian.number(86)).toBe('86');
    expect(italian.number(1234.5)).toBe('1.234,5');
    expect(italian.fileSize(1_677_721)).toBe('1,6 MB');
    expect(italian.fileSize(421_888)).toBe('412 KB');
    expect(italian.weekChange(221, 200)).toBe('+10,5%');
    expect(italian.weekChange(90, 93)).toBe('−3,2%');
    expect(italian.weekChange(50, 50)).toBe('0%');
    expect(italian.weekChange(12, 0)).toBeNull();
  });

  it('names countries in Italian, falling back to the API’s name', () => {
    expect(italian.country({ code: 'PT', name: 'Portugal' })).toBe(
      'Portogallo',
    );
    expect(italian.country({ code: 'QQ', name: 'Nowhere' })).toBe('Nowhere');
  });
});
