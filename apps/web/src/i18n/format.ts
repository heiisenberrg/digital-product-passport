import { weekChange } from '@/features/dashboard/figures';
import {
  dayIn,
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
import type { Locale } from './locale';

/**
 * Dates, numbers and country names in one language. Each mirrors a function
 * in lib/format (or the dashboard's weekChange), with the same parameters.
 * Examples are English · Italian.
 */
export interface Formats {
  /** "Tuesday, 15 December 2026" · "martedì 15 dicembre 2026" */
  longDate: (date: Date) => string;
  /** "9 Dec 2026" · "9 dic 2026" */
  shortDate: (date: Date) => string;
  /** A day from the API, "2026-03-02": "2 Mar 2026" · "2 mar 2026" */
  day: (day: string) => string;
  /** A day from the API, "2026-09-14": "14 September 2026" · "14 settembre 2026" */
  longDay: (day: string) => string;
  /** "11 Dec", or "4 Mar 2025" in another year · "11 dic", "4 mar 2025" */
  dayMonth: (date: Date, now?: Date) => string;
  /** "Today, 08:47", "Yesterday, 18:20", then the date · "Oggi, 08:47", "Ieri, 18:20" */
  signIn: (date: Date, now?: Date) => string;
  /** "13 Dec 2026, 09:46" · "13 dic 2026, 09:46" */
  dateTime: (date: Date) => string;
  /** Mid-sentence: "today, 10:39", "yesterday, 18:20", then date and time · "oggi, 10:39" */
  savedAt: (date: Date, now?: Date) => string;
  /** Where `timeZone` is: "13 Dec, 10:41" · "13 dic, 10:41" */
  scanTime: (date: Date, timeZone: string) => string;
  /** Where `timeZone` is: "10:39" in both */
  timeIn: (date: Date, timeZone: string) => string;
  /** Where `timeZone` is: "13 Dec 2026, 10:39" · "13 dic 2026, 10:39" */
  dateTimeIn: (date: Date, timeZone: string) => string;
  /** "3 min ago", "2 h ago", "1 day ago", then the date · "3 min fa", "2 ore fa", "1 giorno fa" */
  ago: (date: Date, now?: Date) => string;
  /** "America/New_York" → "America/New York" in both */
  timeZone: (timeZone: string) => string;
  /** "1,234.5" · "1.234,5" */
  number: (value: number) => string;
  /** "1.6 MB", "412 KB" · "1,6 MB", "412 KB" */
  fileSize: (bytes: number) => string;
  /** "+10.5%", "−3.2%", "0%"; null with nothing to compare · "+10,5%", "−3,2%" */
  weekChange: (thisWeek: number, previousWeek: number) => string | null;
  /** A country as the API sends it, { code: "PT", name: "Portugal" }: "Portugal" · "Portogallo" */
  country: (country: { code: string; name: string }) => string;
}

/** English is the existing functions themselves, so its output can't change. */
const english: Formats = {
  longDate: formatLongDate,
  shortDate: formatShortDate,
  day: formatDay,
  longDay: formatLongDay,
  dayMonth: formatDayMonth,
  signIn: formatSignIn,
  dateTime: formatDateTime,
  savedAt: formatSavedAt,
  scanTime: formatScanTime,
  timeIn: formatTimeIn,
  dateTimeIn: formatDateTimeIn,
  ago: formatAgo,
  timeZone: formatTimeZone,
  number: formatNumber,
  fileSize: formatFileSize,
  weekChange,
  // The API already names countries in English.
  country: ({ name }) => name,
};

// Built once: an Intl formatter is slow to create and quick to use.
const IT = 'it-IT';
const LONG_DATE = new Intl.DateTimeFormat(IT, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const LONG_DAY = new Intl.DateTimeFormat(IT, {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const SHORT_DATE = new Intl.DateTimeFormat(IT, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const DAY_MONTH = new Intl.DateTimeFormat(IT, {
  day: 'numeric',
  month: 'short',
});
const TIME = new Intl.DateTimeFormat(IT, {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
// Italian leaves 4-digit numbers ungrouped by default ("1234,5"); grouped
// like English, a dashboard's figures line up: "1.234,5".
const NUMBER = new Intl.NumberFormat(IT, {
  maximumFractionDigits: 2,
  useGrouping: 'always',
});
const MEGABYTES = new Intl.NumberFormat(IT, { maximumFractionDigits: 1 });
const PERCENT = new Intl.NumberFormat(IT, {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  useGrouping: 'always',
});
const COUNTRIES = new Intl.DisplayNames(['it'], {
  type: 'region',
  fallback: 'none',
});

const MB = 1024 * 1024;

/**
 * A day from the API, "2026-03-02", as midnight of that day here, so
 * formatting it shows the same day whatever the time zone.
 */
function localDay(day: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date);
}

/** Whether `date` falls today or yesterday, seen from `now`. */
function recentDay(date: Date, now: Date): 'today' | 'yesterday' | null {
  if (date.toDateString() === now.toDateString()) return 'today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  return date.toDateString() === yesterday.toDateString() ? 'yesterday' : null;
}

function dateTime(date: Date): string {
  return `${SHORT_DATE.format(date)}, ${TIME.format(date)}`;
}

const italian: Formats = {
  longDate: (date) => LONG_DATE.format(date),
  shortDate: (date) => SHORT_DATE.format(date),
  day: (day) => SHORT_DATE.format(localDay(day)),
  longDay: (day) => LONG_DAY.format(localDay(day)),
  dayMonth: (date, now = new Date()) =>
    date.getFullYear() === now.getFullYear()
      ? DAY_MONTH.format(date)
      : SHORT_DATE.format(date),
  signIn: (date, now = new Date()) => {
    const recent = recentDay(date, now);
    if (recent === 'today') return `Oggi, ${TIME.format(date)}`;
    if (recent === 'yesterday') return `Ieri, ${TIME.format(date)}`;
    return SHORT_DATE.format(date);
  },
  dateTime,
  savedAt: (date, now = new Date()) => {
    const recent = recentDay(date, now);
    if (recent === 'today') return `oggi, ${TIME.format(date)}`;
    if (recent === 'yesterday') return `ieri, ${TIME.format(date)}`;
    return dateTime(date);
  },
  scanTime: (date, timeZone) =>
    `${DAY_MONTH.format(localDay(dayIn(date, timeZone)))}, ${formatTimeIn(date, timeZone)}`,
  // A 24-hour time reads the same in Italian.
  timeIn: formatTimeIn,
  dateTimeIn: (date, timeZone) =>
    `${SHORT_DATE.format(localDay(dayIn(date, timeZone)))}, ${formatTimeIn(date, timeZone)}`,
  ago: (date, now = new Date()) => {
    const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
    if (minutes < 1) return 'proprio ora';
    if (minutes < 60) return `${minutes} min fa`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return hours === 1 ? '1 ora fa' : `${hours} ore fa`;
    const days = Math.floor(hours / 24);
    if (days < 7) return days === 1 ? '1 giorno fa' : `${days} giorni fa`;
    return SHORT_DATE.format(date);
  },
  timeZone: formatTimeZone,
  number: (value) => NUMBER.format(value),
  // Under 1 MB it's a whole number of KB, written the same in both.
  fileSize: (bytes) =>
    bytes >= MB ? `${MEGABYTES.format(bytes / MB)} MB` : formatFileSize(bytes),
  weekChange: (thisWeek, previousWeek) => {
    if (previousWeek === 0) return null;
    // Rounded to one decimal, as the English weekChange does.
    const change =
      Math.round(((thisWeek - previousWeek) / previousWeek) * 1000) / 10;
    if (change === 0) return '0%';
    return `${change > 0 ? '+' : '−'}${PERCENT.format(Math.abs(change))}%`;
  },
  country: ({ code, name }) => COUNTRIES.of(code) ?? name,
};

const FORMATS: Record<Locale, Formats> = { en: english, it: italian };

/** The formats for `locale`: the same object each time, safe in hook dependencies. */
export function formatsFor(locale: Locale): Formats {
  return FORMATS[locale];
}
