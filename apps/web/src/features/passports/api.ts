'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api/client';
import type { components, operations } from '@/lib/api/schema';

export type PassportList = components['schemas']['PassportList'];
export type PassportListItem = components['schemas']['PassportListItem'];
export type PassportListQuery = NonNullable<
  operations['Passports_list']['parameters']['query']
>;
export type PassportStatus = PassportListItem['status'];
export type WithdrawalReason = components['schemas']['WithdrawalReason'];

/** Every passport query starts with this: publishing and deleting invalidate it. */
export const passportsRoot = ['passports'] as const;
const passportListKey = [...passportsRoot, 'list'] as const;

/**
 * A page of the organization's passports that match the query (active first,
 * then the most recently published), with how many there are of each status.
 * While another page or search loads, the last one stays on screen.
 */
export function usePassports(
  query: PassportListQuery,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: [...passportListKey, query],
    queryFn: async () =>
      unwrap(await api.GET('/passports', { params: { query } })),
    placeholderData: keepPreviousData,
    enabled,
  });
}
