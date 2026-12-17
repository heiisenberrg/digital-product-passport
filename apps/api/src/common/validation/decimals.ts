/**
 * Whether `value` has at most `places` decimals: 12.25 has two, 12.255 three.
 * Rounds to `places` and asks if that is the same number, with no arithmetic
 * that could add float noise (0.29 × 100 is 28.999999999999996) and no fixed
 * tolerance, which figures in the billions outgrow.
 */
export function hasAtMostDecimals(value: number, places: number): boolean {
  return Number(value.toFixed(places)) === value;
}
