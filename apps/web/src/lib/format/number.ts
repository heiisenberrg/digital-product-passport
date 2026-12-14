/**
 * A number typed into a text field: "14.2", "14,2" or " 86 ". Blank is null
 * (not entered); anything else that isn't a number is NaN, for the form to
 * say so.
 */
export function parseDecimal(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  const normalized = trimmed.replace(',', '.');
  return /^-?\d*\.?\d+$/.test(normalized) ? Number(normalized) : Number.NaN;
}

/** Whether `value` has at most `places` decimals, ignoring float noise. */
export function hasAtMostDecimals(value: number, places: number): boolean {
  const scaled = value * 10 ** places;
  return Math.abs(scaled - Math.round(scaled)) < 1e-6;
}

/** 14.2 → "14.2", 86 → "86", 1234.5 → "1,234.5". */
export function formatNumber(value: number): string {
  return value.toLocaleString('en', { maximumFractionDigits: 2 });
}
