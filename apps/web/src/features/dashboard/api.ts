'use client';

import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type Dashboard = components['schemas']['Dashboard'];

/** Creating, publishing and deleting a product invalidate it. */
export const dashboardRoot = ['dashboard'] as const;

/**
 * The dashboard's figures; the sidebar's "Live passports" shares them. Asked
 * for again whenever a page that shows them opens, since editing a product
 * changes what needs attention.
 */
export function useDashboard() {
  return useQuery({
    queryKey: dashboardRoot,
    queryFn: async () => unwrap(await api.GET('/dashboard')),
    staleTime: 0,
  });
}
