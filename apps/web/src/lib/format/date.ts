const longDate = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/**
 * "Sunday, 13 December 2026": the design's long date, in the browser's time zone.
 * Built from parts because en-GB formatting drops the comma after the weekday.
 */
export function formatLongDate(date: Date): string {
  const parts = Object.fromEntries(
    longDate.formatToParts(date).map((part) => [part.type, part.value]),
  );
  return `${parts.weekday}, ${parts.day} ${parts.month} ${parts.year}`;
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/**
 * "9 Dec 2026", in the browser's time zone. Month names are fixed here because
 * en-GB formatting writes September as "Sept" in recent browsers.
 */
export function formatShortDate(date: Date): string {
  return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/**
 * "11 Dec" for a date this year, "11 Dec 2025" for an older one: the design's
 * "Edited 11 Dec". `now` is a parameter so tests can fix it.
 */
export function formatDayMonth(date: Date, now: Date = new Date()): string {
  const dayMonth = `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`;
  return date.getFullYear() === now.getFullYear()
    ? dayMonth
    : `${dayMonth} ${date.getFullYear()}`;
}
