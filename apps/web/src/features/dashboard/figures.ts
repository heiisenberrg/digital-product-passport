import type { Dashboard } from './api';

const PERCENT = new Intl.NumberFormat('en', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/**
 * This week's views against the week before's: "+18.4%", "−3.2%" (a real
 * minus sign), "0%". Null when the week before had none to compare with.
 */
export function weekChange(
  thisWeek: number,
  previousWeek: number,
): string | null {
  if (previousWeek === 0) return null;
  const change =
    Math.round(((thisWeek - previousWeek) / previousWeek) * 1000) / 10;
  if (change === 0) return '0%';
  return `${change > 0 ? '+' : '−'}${PERCENT.format(Math.abs(change))}%`;
}

/** The share of the catalogue that's live, as a whole percentage: 8 of 12 → 67. */
export function liveShare(live: number, total: number): number {
  return total > 0 ? Math.round((live / total) * 100) : 0;
}

export interface WeekBar {
  date: string;
  scans: number;
  /** Of the tallest bar, 0 to 1. */
  fraction: number;
  /** The busiest day (the latest, on a tie); none in a week without scans. */
  peak: boolean;
  today: boolean;
}

/** The dashboard chart's bars: each day's scans, QR and direct together. */
export function weekBars(week: Dashboard['week']): WeekBar[] {
  const totals = week.map((day) => day.qr + day.direct);
  const highest = Math.max(0, ...totals);
  const peak = highest > 0 ? totals.lastIndexOf(highest) : -1;
  return week.map((day, index) => {
    const scans = totals[index] ?? 0;
    return {
      date: day.date,
      scans,
      fraction: highest > 0 ? scans / highest : 0,
      peak: index === peak,
      today: index === week.length - 1,
    };
  });
}
