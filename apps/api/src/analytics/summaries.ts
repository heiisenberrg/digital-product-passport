/** How many scans had one value of a field (null: the scan didn't tell). */
export interface ValueCount {
  value: string | null;
  count: number;
}

/** One field's share of the scans, as the analytics cards show it. */
export interface Breakdown {
  total: number;
  top: { value: string; label: string; count: number }[];
  others: { values: number; count: number };
  unknown: number;
}

export interface DailyScans {
  date: string;
  qr: number;
  direct: number;
}

/** How many values a breakdown names before "N others". */
export const TOP_VALUES = 4;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The most frequent values first (a tie goes alphabetically), the rest summed
 * up as others, and the scans without a value apart. `label` names a value,
 * e.g. IT → Italy.
 */
export function breakdown(
  rows: ValueCount[],
  label: (value: string) => string = (value) => value,
  size = TOP_VALUES,
): Breakdown {
  const known = rows
    .filter(
      (row): row is { value: string; count: number } =>
        row.value !== null && row.count > 0,
    )
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
  const rest = known.slice(size);
  return {
    total: sum(rows.map((row) => row.count)),
    top: known.slice(0, size).map((row) => ({
      value: row.value,
      label: label(row.value),
      count: row.count,
    })),
    others: { values: rest.length, count: sum(rest.map((row) => row.count)) },
    unknown: sum(
      rows.filter((row) => row.value === null).map((row) => row.count),
    ),
  };
}

/** The `count` calendar days ending on `last` (YYYY-MM-DD), oldest first. */
export function daysEnding(last: string, count: number): string[] {
  const end = Date.parse(`${last}T00:00:00Z`);
  return Array.from({ length: count }, (_, index) =>
    new Date(end - (count - 1 - index) * DAY_MS).toISOString().slice(0, 10),
  );
}

/** The day with the most scans (the latest, on a tie); null when none. */
export function peakOf(
  daily: DailyScans[],
): { date: string; scans: number } | null {
  let peak: { date: string; scans: number } | null = null;
  for (const day of daily) {
    const scans = day.qr + day.direct;
    if (scans > 0 && (!peak || scans >= peak.scans)) {
      peak = { date: day.date, scans };
    }
  }
  return peak;
}

/** Scans per day over the period, to one decimal. */
export function dailyAverage(scans: number, days: number): number {
  return Math.round((scans / days) * 10) / 10;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
