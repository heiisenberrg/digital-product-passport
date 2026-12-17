'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type Analytics = components['schemas']['Analytics'];
export type Breakdown = components['schemas']['Breakdown'];
export type LatestScan = components['schemas']['LatestScan'];
/** With a product chosen, the product every figure is for. */
export type AnalyticsProduct = NonNullable<Analytics['product']>;
/** The period, as the query names it: the last 7, 30 or 90 days. */
export type Period = components['schemas']['AnalyticsQuery']['days'];

/** Every analytics query starts with this: deleting a product invalidates it. */
export const analyticsRoot = ['analytics'] as const;

/**
 * The Analytics page's figures for a period: the organization's, or with
 * `productId` that product's alone. Switching keeps the previous figures on
 * screen until the new ones arrive.
 */
export function useAnalytics(days: Period, productId?: string) {
  return useQuery({
    queryKey: [...analyticsRoot, days, productId ?? 'all'],
    queryFn: async () =>
      unwrap(
        await api.GET('/analytics', {
          params: { query: { days, productId } },
        }),
      ),
    // Scans arrive from other devices, outside this browser's mutations.
    staleTime: 0,
    refetchInterval: 15_000,
    placeholderData: keepPreviousData,
  });
}
