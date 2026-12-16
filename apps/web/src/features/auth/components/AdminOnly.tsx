'use client';

import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import type { ReactNode } from 'react';
import { NotAllowed } from '@/components/feedback/NotAllowed';
import { useMessages } from '@/i18n/I18nProvider';
import { useCurrentUser } from '../session';

/**
 * Shows its children to administrators and the 403 page to everyone else.
 * The API refuses editors on its own; this spares them a page they can't use.
 */
export function AdminOnly({ children }: { children: ReactNode }) {
  const { data: user, error } = useCurrentUser();
  // Not a 401 (the client already sent those to /login): the error page shows it.
  if (error) throw error;
  if (!user) return <PageSkeleton />;
  if (user.role !== 'ADMIN') return <NotAllowed />;
  return children;
}

function PageSkeleton() {
  const t = useMessages();
  return (
    <Stack
      role="status"
      aria-busy="true"
      aria-label={t.common.loading}
      sx={{ gap: 5 }}
    >
      <Skeleton width={220} height={36} />
      <Skeleton variant="rounded" height={240} />
    </Stack>
  );
}
