'use client';

import { useMutation } from '@tanstack/react-query';
import { api, unwrap } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type ChangePasswordInput =
  components['schemas']['ChangePasswordRequest'];

/**
 * Changes your password. Every other sign-in of yours ends; this one carries
 * on, as the answer sets fresh session cookies.
 */
export function useChangePassword() {
  return useMutation({
    mutationFn: async (body: ChangePasswordInput) => {
      unwrap(await api.PATCH('/users/me/password', { body }));
    },
  });
}
