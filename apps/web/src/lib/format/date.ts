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
