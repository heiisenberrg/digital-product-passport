'use client';

import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type PassportListItem = components['schemas']['PassportListItem'];
export type WithdrawalReason = components['schemas']['WithdrawalReason'];

/** Every passport query starts with this: publishing and deleting invalidate it. */
export const passportsRoot = ['passports'] as const;
const passportListKey = [...passportsRoot, 'list'] as const;

/** The organization's passports: active first, then the most recently published. */
export function usePassports() {
  return useQuery({
    queryKey: passportListKey,
    queryFn: async () => unwrap(await api.GET('/passports')).data,
  });
}
