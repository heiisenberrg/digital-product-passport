'use client';

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { currentUserKey } from '@/features/auth/session';
import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type User = components['schemas']['User'];
export type CreateUserInput = components['schemas']['CreateUserRequest'];
export type UpdateUserInput = components['schemas']['UpdateUserRequest'];

export const usersKey = ['users'] as const;

/**
 * Everyone in the organization, active users first, each by name; with `q`,
 * only those with every word of it in their name or email address. While a
 * new search loads, the last one's people stay on screen.
 */
export function useUsers(
  q = '',
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: [...usersKey, q],
    queryFn: async () =>
      unwrap(
        await api.GET('/users', { params: { query: { q: q || undefined } } }),
      ).data,
    placeholderData: q ? keepPreviousData : undefined,
    enabled,
  });
}

/** Settles once the list has been fetched again, so a dialog closes onto the new row. */
export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateUserInput) =>
      unwrap(await api.POST('/users', { body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: usersKey }),
  });
}

/**
 * Role, active state or a new password. Settles once the list has been
 * fetched again. Changing your own role also refreshes who you are, so the
 * sidebar and this page follow at once.
 */
export function useUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: UpdateUserInput & { id: string }) =>
      unwrap(
        await api.PATCH('/users/{id}', { params: { path: { id } }, body }),
      ),
    // Also after a failure: a refusal often means someone else changed the list.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: usersKey }),
        queryClient.invalidateQueries({ queryKey: currentUserKey }),
      ]),
  });
}
