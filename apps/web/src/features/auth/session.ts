'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type CurrentUser = components['schemas']['CurrentUser'];
export type UserRole = CurrentUser['role'];

export const currentUserKey = ['auth', 'me'] as const;

export const ROLE_LABEL: Record<UserRole, string> = {
  ADMIN: 'Administrator',
  EDITOR: 'Editor',
};

/** "Elena Rossi" → "ER". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? '';
  const last = words.length > 1 ? (words.at(-1)?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

/** The signed-in user (GET /auth/me), shared by the shell and every page. */
export function useCurrentUser() {
  return useQuery({
    queryKey: currentUserKey,
    queryFn: async () => unwrap(await api.GET('/auth/me')),
    staleTime: 5 * 60_000,
  });
}

export function useSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: { email: string; password: string }) =>
      unwrap(await api.POST('/auth/login', { body })),
    // The answer carries the user: the shell renders without asking again.
    onSuccess: (data) => queryClient.setQueryData(currentUserKey, data.user),
  });
}

export function useSignOut() {
  return useMutation({
    mutationFn: async () => {
      unwrap(await api.POST('/auth/logout'));
    },
    // Even if the call failed, leave nothing of this user's data behind. A full
    // page load drops the screen and every cached query in one go; clearing the
    // cache first would let the still-mounted shell ask for /auth/me again, and
    // that refused call would read as "Your session ended".
    onSettled: () => {
      window.location.replace('/login');
    },
  });
}
