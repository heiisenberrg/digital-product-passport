'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type Category = components['schemas']['Category'];

export const categoriesKey = ['categories'] as const;

/** Active categories (in the order added), then archived ones (newest first). */
export function useCategories() {
  return useQuery({
    queryKey: categoriesKey,
    queryFn: async () => unwrap(await api.GET('/categories')).data,
  });
}

/**
 * Adds a category, or renames one when `id` is given. Settles once the list
 * has been fetched again, so a dialog can close onto the updated table.
 */
export function useSaveCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, name }: { id?: string; name: string }) =>
      id
        ? unwrap(
            await api.PATCH('/categories/{id}', {
              params: { path: { id } },
              body: { name },
            }),
          )
        : unwrap(await api.POST('/categories', { body: { name } })),
    // Also after a failure: a duplicate or a conflict often means someone else
    // changed the list.
    onSettled: () => queryClient.invalidateQueries({ queryKey: categoriesKey }),
  });
}

export function useArchiveCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      unwrap(
        await api.DELETE('/categories/{id}', { params: { path: { id } } }),
      );
    },
    // Also after a failure: someone else may have changed the list.
    onSettled: () => queryClient.invalidateQueries({ queryKey: categoriesKey }),
  });
}
