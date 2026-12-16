'use client';

import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import { useMessages } from '@/i18n/I18nProvider';
import { sidebar } from '@/theme/tokens';
import { useDashboard } from '../api';
import { liveShare } from '../figures';

/**
 * The sidebar's "Live passports · 8 of 12 products published", with a bar
 * for the share. On the dark sidebar in both themes, so its colours are
 * fixed. Says nothing if the figures can't be loaded.
 */
export function LivePassports() {
  const { data, isError } = useDashboard();
  const words = useMessages().insights.dashboard;
  if (isError) return null;
  const live = data?.passports.live ?? 0;
  const total = data?.products.total ?? 0;
  const share = liveShare(live, total);

  return (
    <Box
      sx={{
        borderRadius: '10px',
        bgcolor: sidebar.panel,
        p: 3.5,
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
      }}
    >
      <Box component="span" sx={{ fontSize: 12, color: sidebar.muted }}>
        {words.livePassports}
      </Box>
      <Box
        component="span"
        sx={{ fontSize: 14, fontWeight: 600, color: '#FFFFFF' }}
      >
        {data ? (
          words.livePublished(live, total)
        ) : (
          <Skeleton width={150} sx={{ bgcolor: 'rgba(255, 255, 255, 0.12)' }} />
        )}
      </Box>
      <Box
        aria-hidden="true"
        sx={{ height: 6, borderRadius: '3px', bgcolor: sidebar.avatar }}
      >
        <Box
          sx={{
            width: `${share}%`,
            height: '100%',
            borderRadius: '3px',
            bgcolor: sidebar.muted,
          }}
        />
      </Box>
    </Box>
  );
}
