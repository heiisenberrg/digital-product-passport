'use client';

import Skeleton from '@mui/material/Skeleton';
import type { ReactNode } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { useCurrentUser } from '@/features/auth/session';
import { useFormats, useMessages } from '@/i18n/I18nProvider';

/**
 * "Dashboard" with "Nordvik Outdoor · Sunday, 13 December 2026" under it.
 * The date is today's in the browser's time zone, so it's written only in the
 * browser, once the user has loaded (never in the prerendered page).
 */
export function DashboardHeader({ actions }: { actions?: ReactNode }) {
  const { data: user } = useCurrentUser();
  const t = useMessages();
  const fmt = useFormats();
  return (
    <PageHeader
      title={t.common.dashboard}
      subtitle={
        user ? (
          `${user.organization.name} · ${fmt.longDate(new Date())}`
        ) : (
          <Skeleton width={260} />
        )
      }
      actions={actions}
    />
  );
}
