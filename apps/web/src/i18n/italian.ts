/** Each article before a date, and how it reads before a vowel. */
const ELIDED = { il: 'l’', al: 'all’', dal: 'dall’' } as const;

/**
 * An Italian article and the date after it: "il 9 dic" but "l’8 dic",
 * "l’11 dic" and "l’1 dic", whose numbers (otto, undici, uno) start with a
 * vowel. `date` starts with its day, as Italian dates are written.
 */
export function withArticle(
  article: keyof typeof ELIDED,
  date: string,
): string {
  return /^(1|8|11)(?!\d)/.test(date)
    ? `${ELIDED[article]}${date}`
    : `${article} ${date}`;
}
