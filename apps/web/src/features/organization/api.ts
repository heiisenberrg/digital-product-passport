'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { currentUserKey } from '@/features/auth/session';
import {
  api,
  type UploadProgress,
  unwrap,
  uploadOptions,
} from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type Organization = components['schemas']['Organization'];
export type OrganizationInput =
  components['schemas']['UpdateOrganizationRequest'];

export const organizationKey = ['organization'] as const;

/** The signed-in user's organization: profile, logo, time zone, public base URL. */
export function useOrganization() {
  return useQuery({
    queryKey: organizationKey,
    queryFn: async () => unwrap(await api.GET('/organization')),
  });
}

/** Shows the saved organization, and its name in the sidebar. */
function useOrganizationChanged() {
  const queryClient = useQueryClient();
  return (organization: Organization) => {
    queryClient.setQueryData(organizationKey, organization);
    void queryClient.invalidateQueries({ queryKey: currentUserKey });
  };
}

export function useUpdateOrganization() {
  const changed = useOrganizationChanged();
  return useMutation({
    mutationFn: async (body: OrganizationInput) =>
      unwrap(await api.PATCH('/organization', { body })),
    onSuccess: changed,
  });
}

/** Sets the logo, replacing any there was. */
export function useUploadLogo() {
  const changed = useOrganizationChanged();
  return useMutation({
    mutationFn: async ({
      file,
      progress,
    }: {
      file: File;
      progress?: UploadProgress;
    }) => {
      const form = new FormData();
      form.append('file', file);
      return unwrap(
        await api.POST('/organization/logo', {
          // The schema types the multipart field; it travels as FormData.
          body: form as unknown as { file: string },
          bodySerializer: (body) => body as unknown as FormData,
          ...uploadOptions(progress),
        }),
      );
    },
    onSuccess: changed,
  });
}

export function useRemoveLogo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      unwrap(await api.DELETE('/organization/logo'));
    },
    onSuccess: () =>
      queryClient.setQueryData<Organization>(
        organizationKey,
        (organization) => organization && { ...organization, logo: null },
      ),
  });
}
