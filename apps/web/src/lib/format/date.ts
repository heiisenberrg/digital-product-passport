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
 * A calendar day from the API, "2026-03-02", as "2 Mar 2026". Read from the
 * text, not through Date, so no time zone can move it to the 1st.
 */
export function formatDay(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return `${date} ${SHORT_MONTHS[(month ?? 1) - 1]} ${year}`;
}

const LONG_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** A calendar day from the API, "2026-09-14", as "14 September 2026": the passport's dates. */
export function formatLongDay(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return `${date} ${LONG_MONTHS[(month ?? 1) - 1]} ${year}`;
}

/** "2 October 2026", in the browser's time zone. */
export function formatFullDate(date: Date): string {
  return `${date.getDate()} ${LONG_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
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

/**
 * When someone last signed in, as the Users table shows it: "Today, 08:47",
 * "Yesterday, 18:20", then "14 Oct 2026". 24-hour times, in the browser's
 * time zone. `now` is a parameter so tests can fix it.
 */
export function formatSignIn(date: Date, now: Date = new Date()): string {
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (sameDay(date, now)) return `Today, ${time}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) return `Yesterday, ${time}`;
  return formatShortDate(date);
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}
