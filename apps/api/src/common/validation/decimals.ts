/**
 * Whether `value` has at most `places` decimals: 12.25 has two, 12.255 three.
 * Compares in whole units of the last place, so 0.1 + 0.2 style float noise
 * doesn't count as an extra decimal.
 */
export function hasAtMostDecimals(value: number, places: number): boolean {
  const scaled = value * 10 ** places;
  return Math.abs(scaled - Math.round(scaled)) < 1e-6;
}
