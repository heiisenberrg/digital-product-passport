'use client';

import { useEffect, useReducer, useRef } from 'react';

/**
 * Returns `focus(id)`: moves focus to the element with that id once React has
 * drawn it, and once it can take focus. After a request ends the element may
 * not exist yet (the list hasn't caught up), or still be disabled by the
 * request: a frame later is too soon to be sure, so this waits for a render
 * where it's there and enabled.
 */
export function useFocusAfterRender(): (id: string) => void {
  const target = useRef<string | null>(null);
  // A render even when nothing else changed, so the effect below runs.
  const [, rerender] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    const element = target.current
      ? document.getElementById(target.current)
      : null;
    if (!element || element.matches(':disabled')) return;
    target.current = null;
    element.focus();
  });

  return (id: string) => {
    target.current = id;
    rerender();
  };
}
