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
  return {
    date,
    month: SHORT_MONTHS[month - 1] ?? '',
    weekday:
      WEEKDAYS[new Date(Date.UTC(year, month - 1, date)).getUTCDay()] ?? '',
  };
}

/** "Saturday": a 7-day period names its days. */
export function weekdayOf(day: string): string {
  return parts(day).weekday;
}

/** "12 Dec". */
export function dayMonthOf(day: string): string {
  const { date, month } = parts(day);
  return `${date} ${month}`;
}

/**
 * The labels under the bars. Over 7 days every day is named, "Mon 7"; over
 * 30 or 90, seven dates spread across ("14 Nov"). The last is "Today".
 */
export function axisLabels(days: string[]): string[] {
  const last = days.length - 1;
  if (days.length <= 7) {
    return days.map((day, index) =>
      index === last
        ? 'Today'
        : `${weekdayOf(day).slice(0, 3)} ${parts(day).date}`,
    );
  }
  return Array.from({ length: 7 }, (_, index) => {
    const at = Math.round((index * last) / 6);
    return at === last ? 'Today' : dayMonthOf(days[at] ?? '');
  });
}

/** A count's share of the total: "28%", "<1%" for a sliver, "0%" for none. */
export function shareOf(count: number, total: number): string {
  if (total === 0 || count === 0) return '0%';
  const percent = (count / total) * 100;
  return percent < 1 ? '<1%' : `${Math.round(percent)}%`;
}
