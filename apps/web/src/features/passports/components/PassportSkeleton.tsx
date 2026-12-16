'use client';

import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import { useMessages } from '@/i18n/I18nProvider';

/**
 * The public passport while it loads. It is part of the page's prebuilt
 * shell, so it takes the language in the browser, not from the server.
 */
export function PassportSkeleton() {
  const t = useMessages();
  return (
    <Box
      role="status"
      aria-busy="true"
      aria-label={t.passport.loading}
      sx={{ minHeight: '100vh', bgcolor: 'background.default' }}
    >
      <Box
        sx={{
          height: 61,
          bgcolor: 'background.paper',
          borderBottom: 1,
          borderColor: 'divider',
        }}
      />
      <Box
        sx={{
          maxWidth: 1120,
          mx: 'auto',
          p: '32px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: 5,
        }}
      >
        <Skeleton variant="rounded" height={380} sx={{ borderRadius: 4 }} />
        <Skeleton variant="rounded" width={420} height={36} />
        <Skeleton variant="rounded" height={180} />
      </Box>
    </Box>
  );
}
