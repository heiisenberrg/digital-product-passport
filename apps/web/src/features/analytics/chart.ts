import type { Locale } from '@/i18n/locale';
import { messagesFor } from '@/i18n/messages';
import { SHORT_MONTHS } from '@/lib/format/date';

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

// English keeps its fixed names (en-GB writes September "Sept"); Italian
// asks Intl, built once. A calendar day is read in UTC, so no time zone can
// move it to the day before.
const IT_WEEKDAY = new Intl.DateTimeFormat('it-IT', {
  weekday: 'long',
  timeZone: 'UTC',
});
const IT_SHORT_WEEKDAY = new Intl.DateTimeFormat('it-IT', {
  weekday: 'short',
  timeZone: 'UTC',
});
const IT_DAY_MONTH = new Intl.DateTimeFormat('it-IT', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/** The y-axis has this many steps above 0. */
export const AXIS_STEPS = 4;

/**
 * The top of the y-axis: the highest day rounded up to 4 even steps of 1, 2
 * or 5 × 10ⁿ (334 → 400, 3 → 4), so the gridlines read as round numbers.
 */
export function axisTop(highest: number): number {
  const raw = Math.max(1, highest / AXIS_STEPS);
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ??
    10 * magnitude;
  return step * AXIS_STEPS;
}

/** A calendar day from the API, read as such: no time zone can move it. */
function parts(day: string) {
  const [year = 1970, month = 1, date = 1] = day.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, date));
  return {
    date,
    month: SHORT_MONTHS[month - 1] ?? '',
    weekday: WEEKDAYS[utc.getUTCDay()] ?? '',
    utc,
  };
}

/** "Saturday" · "sabato": a 7-day period names its days. */
export function weekdayOf(day: string, locale: Locale = 'en'): string {
  const { weekday, utc } = parts(day);
  return locale === 'it' ? IT_WEEKDAY.format(utc) : weekday;
}

/** "Sat" · "sab": under a week's bars. */
export function shortWeekdayOf(day: string, locale: Locale = 'en'): string {
  return locale === 'it'
    ? IT_SHORT_WEEKDAY.format(parts(day).utc)
    : weekdayOf(day).slice(0, 3);
}

/** "12 Dec" · "12 dic". */
export function dayMonthOf(day: string, locale: Locale = 'en'): string {
  const { date, month, utc } = parts(day);
  return locale === 'it' ? IT_DAY_MONTH.format(utc) : `${date} ${month}`;
}

/**
 * The labels under the bars. Over 7 days every day is named, "Mon 7"; over
 * 30 or 90, seven dates spread across ("14 Nov"). The last is "Today".
 */
export function axisLabels(days: string[], locale: Locale = 'en'): string[] {
  const { today } = messagesFor(locale).insights;
  const last = days.length - 1;
  if (days.length <= 7) {
    return days.map((day, index) =>
      index === last
        ? today
        : `${shortWeekdayOf(day, locale)} ${parts(day).date}`,
    );
  }
  return Array.from({ length: 7 }, (_, index) => {
    const at = Math.round((index * last) / 6);
    return at === last ? today : dayMonthOf(days[at] ?? '', locale);
  });
}

/** A count's share of the total: "28%", "<1%" for a sliver, "0%" for none. */
export function shareOf(count: number, total: number): string {
  if (total === 0 || count === 0) return '0%';
  const percent = (count / total) * 100;
  return percent < 1 ? '<1%' : `${Math.round(percent)}%`;
}
