'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';
import type { Params } from './list-params';

/**
 * A page's state kept in the address bar, so a search can be shared,
 * bookmarked and come back to. `read` turns the query into state and `write`
 * the state into a query; both should be module functions. An update replaces
 * the history entry, so typing doesn't add one per word. Reads the URL: render
 * inside <Suspense>.
 */
export function useUrlState<T>(
  read: (params: Params) => T,
  write: (state: T) => URLSearchParams,
) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const state = useMemo(() => read(searchParams), [read, searchParams]);
  const setState = useCallback(
    (next: T) => {
      const query = write(next).toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    },
    [router, pathname, write],
  );
  return [state, setState] as const;
}
