/**
 * The rule that spans a product's materials (D22: cross-row rules live in
 * code): together they can't make up more than 100% of the product.
 * Publishing, a later slice, needs exactly 100% when there are any.
 *
 * Percentages have two decimals, so totals are added in whole hundredths:
 * 33.33 + 33.33 + 33.34 is exactly 100, with no float drift.
 */
export function totalHundredths(percentages: readonly number[]): number {
  return percentages.reduce(
    (sum, percentage) => sum + Math.round(percentage * 100),
    0,
  );
}

/** 10800 → "108%", 9950 → "99.5%". */
export function formatPercent(hundredths: number): string {
  return `${hundredths / 100}%`;
}

/** Why the list can't be saved, or null when its total is 100% or less. */
export function overTotalError(percentages: readonly number[]): string | null {
  const total = totalHundredths(percentages);
  if (total <= 10_000) return null;
  return `The total is ${formatPercent(total)}. Bring it down to 100% to save the list.`;
}
