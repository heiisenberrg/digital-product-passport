/** The words of a search, as the API matches them: runs of letters and digits. */
export function searchWords(query: string): string[] {
  const words = query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return [...new Set(words)];
}

export interface TextPart {
  text: string;
  match: boolean;
}

/**
 * Text cut into what a search found and the rest: everywhere one of its words
 * occurs, ignoring case. "Lyngen Softshell Pants" for "shell" gives
 * "Lyngen Soft", "shell" (a match), " Pants".
 */
export function highlightParts(text: string, query: string): TextPart[] {
  const words = searchWords(query);
  const lower = text.toLowerCase();
  // Lowercasing can change a string's length (İ); then don't guess.
  if (words.length === 0 || lower.length !== text.length) {
    return [{ text, match: false }];
  }

  const matched = new Array<boolean>(text.length).fill(false);
  for (const word of words) {
    for (
      let at = lower.indexOf(word);
      at !== -1;
      at = lower.indexOf(word, at + 1)
    ) {
      matched.fill(true, at, at + word.length);
    }
  }

  const parts: TextPart[] = [];
  let start = 0;
  for (let i = 1; i <= text.length; i++) {
    if (i === text.length || matched[i] !== matched[start]) {
      parts.push({
        text: text.slice(start, i),
        match: matched[start] ?? false,
      });
      start = i;
    }
  }
  return parts.length > 0 ? parts : [{ text, match: false }];
}
