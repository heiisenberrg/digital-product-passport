'use client';

import { useEffect, useState } from 'react';

/** Pages whose arrival has played since this page load. A reload empties it. */
const played = new Set<string>();

/** Long enough for the longest arrival motion (a count or a fill, 600 ms). */
export const ARRIVAL_MS = 1000;

/**
 * True while `page` plays its arrival motion, the first time it is shown
 * since the page loaded; false once that has played, and on every return.
 *
 * Next keeps a page you leave, hidden (React's Activity), and shows it again
 * with its state when you come back. Showing it restarts its CSS animations
 * and re-runs its effects, so the motion is switched off in state, which is
 * kept: once it has played, this turns false. A page Next has dropped comes
 * back new, so the Set remembers it too.
 *
 * `ready` is false while the page still waits for its data: the motion, and
 * the time it is given, start when what moves is there.
 */
export function useFirstVisit(page: string, ready = true): boolean {
  const [arriving, setArriving] = useState(() => !played.has(page));
  useEffect(() => {
    if (!arriving || !ready) return;
    const timer = setTimeout(() => {
      played.add(page);
      setArriving(false);
    }, ARRIVAL_MS);
    return () => clearTimeout(timer);
  }, [arriving, ready, page]);
  return arriving;
}
