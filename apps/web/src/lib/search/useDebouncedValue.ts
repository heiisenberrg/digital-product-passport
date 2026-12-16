'use client';

import { useEffect, useState } from 'react';

/** How long typing pauses before a search goes out. */
export const SEARCH_DELAY = 300;

/** The value, once it has stopped changing for `delay` milliseconds. */
export function useDebouncedValue<T>(value: T, delay = SEARCH_DELAY): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}
