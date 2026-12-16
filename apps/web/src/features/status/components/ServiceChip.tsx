'use client';

import Box from '@mui/material/Box';
import { useMessages } from '@/i18n/I18nProvider';
import type { ServiceState } from '../health-probe';

/**
 * "Up" is neutral grey, not green: the design keeps colour for things that need
 * attention ("Down" in red).
 */
export function ServiceChip({ state }: { state: ServiceState }) {
  const t = useMessages();
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 1.5,
        px: 2.5,
        py: '3px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        lineHeight: '18px',
        whiteSpace: 'nowrap',
        ...(state === 'up' && {
          bgcolor: 'dpp.neutral',
          color: 'text.primary',
        }),
        ...(state === 'down' && {
          bgcolor: 'dpp.errorTint',
          color: 'dpp.errorStrong',
        }),
        ...((state === 'not-checked' || state === 'off') && {
          color: 'text.secondary',
          border: 1,
          borderColor: 'dpp.borderStrong',
          py: '2px',
        }),
      }}
    >
      {(state === 'up' || state === 'down') && (
        <Box
          component="span"
          aria-hidden
          sx={{ width: 6, height: 6, borderRadius: 3, bgcolor: 'currentColor' }}
        />
      )}
      {t.shell.status.states[state]}
    </Box>
  );
}
