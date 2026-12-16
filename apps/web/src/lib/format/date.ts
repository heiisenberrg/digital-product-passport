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

/** Three-letter month names, fixed (en-GB writes September as "Sept"). */
export const SHORT_MONTHS = [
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

/** "13 Dec 2026, 09:46": a moment, 24-hour, in the browser's time zone. */
export function formatDateTime(date: Date): string {
  return `${formatShortDate(date)}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * When something was saved, mid-sentence: "today, 10:39", "yesterday,
 * 18:20", then "13 Dec 2026, 09:46". `now` is a parameter so tests can fix it.
 */
export function formatSavedAt(date: Date, now: Date = new Date()): string {
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (sameDay(date, now)) return `today, ${time}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) return `yesterday, ${time}`;
  return formatDateTime(date);
}

/**
 * When a scan happened, as Analytics lists it: "13 Dec, 10:41", 24-hour, in
 * `timeZone` (the organization's), whatever the browser's is.
 */
export function formatScanTime(date: Date, timeZone: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone,
      day: 'numeric',
      month: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  const month = SHORT_MONTHS[Number(parts.month) - 1];
  return `${parts.day} ${month}, ${parts.hour}:${parts.minute}`;
}

/** A moment's calendar day and clock time where `timeZone` is. */
function zoned(date: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

/** "2026-12-13": the calendar day a moment falls on in `timeZone`. */
export function dayIn(date: Date, timeZone: string): string {
  return zoned(date, timeZone).day;
}

/** "10:39": a moment's time in `timeZone`, 24-hour. */
export function formatTimeIn(date: Date, timeZone: string): string {
  return zoned(date, timeZone).time;
}

/**
 * "13 Dec 2026, 10:39": a moment in `timeZone` (the organization's), as the
 * audit log shows it, whatever the browser's time zone is.
 */
export function formatDateTimeIn(date: Date, timeZone: string): string {
  const { day, time } = zoned(date, timeZone);
  return `${formatDay(day)}, ${time}`;
}

/**
 * How long ago, roughly: "just now", "3 min ago", "2 h ago", "1 day ago",
 * then the date. `now` is a parameter so tests can fix it.
 */
export function formatAgo(date: Date, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return days === 1 ? '1 day ago' : `${days} days ago`;
  return formatShortDate(date);
}

/** An IANA time zone as people read it: "America/New_York" → "America/New York". */
export function formatTimeZone(timeZone: string): string {
  return timeZone.replaceAll('_', ' ');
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
