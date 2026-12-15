/**
 * Calendar days (a Postgres DATE) as the API sends them: "YYYY-MM-DD", no time
 * and no zone. Prisma maps a DATE to a Date at 00:00 UTC.
 */

/** "2026-09-14" → that day at 00:00 UTC, which a Postgres DATE stores as 2026-09-14. */
export function toDate(day: string): Date;
export function toDate(day: string | null): Date | null;
export function toDate(day: string | null): Date | null {
  return day === null ? null : new Date(`${day}T00:00:00.000Z`);
}

/** A DATE column's value back to "2026-09-14". */
export function isoDay(date: Date): string;
export function isoDay(date: Date | null): string | null;
export function isoDay(date: Date | null): string | null {
  return date ? date.toISOString().slice(0, 10) : null;
}

/**
 * Today's date where the organization is, e.g. "2026-12-14" in Europe/Rome
 * while it is still the 13th in UTC. `now` is for tests.
 */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  return dayIn(timeZone, now);
}

/**
 * The calendar day a moment falls on where the organization is: a passport
 * published at 00:30 in Rome was published on that day, not the UTC one before.
 */
export function dayIn(timeZone: string, at: Date): string {
  // en-CA writes dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
}
