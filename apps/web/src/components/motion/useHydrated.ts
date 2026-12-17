'use client';

import { useSyncExternalStore } from 'react';

/** Nothing to listen to: the answer only changes once, after hydration. */
const subscribe = () => () => {};

/**
 * Whether the page's script has taken over: false on the server and while
 * React hydrates the server's HTML, true from then on (and from the start
 * of a render in the browser, as after a link). As in I18nProvider,
 * useSyncExternalStore's third argument is what the server rendered, so
 * hydration matches; React then renders again with the second.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
