import { z } from 'zod';

const MAX_SEARCH_LENGTH = 100;
/** More words than this add little and make the query slower. */
const MAX_TERMS = 8;

/** A search box's text: trimmed, up to 100 characters. Blank means no search. */
export const searchTextSchema = z
  .string()
  .trim()
  .max(MAX_SEARCH_LENGTH, `Use at most ${MAX_SEARCH_LENGTH} characters.`)
  .transform((text) => text || undefined)
  .optional();

/**
 * The words of a search, lowercased: runs of letters and digits, so punctuation
 * (a SKU's hyphens, quotes, the operators of PostgreSQL's query syntax) never
 * reaches a query. "NVK-JKT 2041" gives nvk, jkt, 2041.
 */
export function searchTerms(text: string): string[] {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return [...new Set(words)].slice(0, MAX_TERMS);
}

/**
 * A PostgreSQL tsquery matching every word as a prefix ("fjell" finds
 * "Fjellvind"), or null when the text has no words.
 */
export function prefixTsQuery(text: string): string | null {
  const terms = searchTerms(text);
  return terms.length > 0 ? terms.map((term) => `${term}:*`).join(' & ') : null;
}

/** An ILIKE pattern matching the text anywhere, with its own % and _ taken literally. */
export function containsPattern(text: string): string {
  return `%${escapeLike(text)}%`;
}

/** An ILIKE pattern matching text that starts with this one. */
export function startsWithPattern(text: string): string {
  return `${escapeLike(text)}%`;
}

/**
 * LIKE's own characters (and its escape character, the backslash) taken
 * literally. Also for Prisma's `contains`, which passes % and _ through.
 */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}
