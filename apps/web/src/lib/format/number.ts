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

/**
 * Whether `value` has at most `places` decimals, ignoring float noise: rounds
 * to `places` and asks if that is the same number (the API's own check).
 */
export function hasAtMostDecimals(value: number, places: number): boolean {
  return Number(value.toFixed(places)) === value;
}

/** A count with its noun: "1 product", "33 passports", "0 drafts". */
export function countOf(n: number, noun: string): string {
  return `${formatNumber(n)} ${noun}${n === 1 ? '' : 's'}`;
}

/** 14.2 → "14.2", 86 → "86", 1234.5 → "1,234.5". */
export function formatNumber(value: number): string {
  return value.toLocaleString('en', { maximumFractionDigits: 2 });
}

const KB = 1024;
const MB = 1024 * 1024;

/**
 * A file size as the editor shows it, 1 MB being 1024 × 1024 bytes like the
 * API's limits: 1677721 → "1.6 MB", 7549747 → "7.2 MB", 421888 → "412 KB".
 */
export function formatFileSize(bytes: number): string {
  if (bytes >= MB) {
    return `${(bytes / MB).toLocaleString('en', { maximumFractionDigits: 1 })} MB`;
  }
  return `${Math.max(1, Math.round(bytes / KB))} KB`;
}
