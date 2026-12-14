'use client';

import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type Country = components['schemas']['Country'];

/** The ISO 3166-1 list, sorted by name. Reference data: fetched once per tab. */
export function useCountries() {
  return useQuery({
    queryKey: ['countries'],
    queryFn: async () => unwrap(await api.GET('/countries')).data,
    staleTime: Infinity,
  });
}
