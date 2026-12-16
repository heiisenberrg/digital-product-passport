'use client';

import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import { useMessages } from '@/i18n/I18nProvider';

/**
 * The System status page while the server checks: the board's shape. A
 * client component so its name for screen readers follows the language.
 */
export function StatusSkeleton() {
  const t = useMessages();
  return (
    <Box
      role="status"
      aria-busy="true"
      aria-label={t.shell.status.checking}
      sx={{
        maxWidth: 760,
        mx: 'auto',
        px: 6,
        pt: 10,
        display: 'flex',
        flexDirection: 'column',
        gap: 5,
      }}
    >
      <Skeleton variant="rounded" width={260} height={36} />
      <Skeleton variant="rounded" height={52} />
      <Skeleton variant="rounded" height={220} />
      <Skeleton variant="rounded" height={220} />
    </Box>
  );
}
