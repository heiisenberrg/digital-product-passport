'use client';

import { useEffect, useRef, useState } from 'react';
import { useDebouncedValue } from './useDebouncedValue';

/**
 * A search box's text, kept with the search the page shows (`q`): what's
 * typed goes to `onSearch` once typing pauses, and a search changed elsewhere
 * (a Clear search button, Back, a link) shows in the box.
 */
export function useSearchText(q: string, onSearch: (q: string) => void) {
  const [text, setText] = useState(q);
  const [shown, setShown] = useState(q);
  if (q !== shown) {
    setShown(q);
    if (q !== text.trim()) setText(q);
  }

  const settled = useDebouncedValue(text);
  const sent = useRef(settled);
  useEffect(() => {
    if (settled === sent.current) return;
    sent.current = settled;
    if (settled.trim() !== q) onSearch(settled.trim());
  }, [settled, q, onSearch]);

  return [text, setText] as const;
}
