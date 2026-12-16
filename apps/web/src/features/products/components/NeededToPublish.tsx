'use client';

import Box from '@mui/material/Box';
import type { ReactNode } from 'react';
import { useMessages } from '@/i18n/I18nProvider';

/** A label with the design's grey "Needed to publish" tag after it. */
export function NeededToPublish({ children }: { children: ReactNode }) {
  const t = useMessages();
  return (
    <>
      {children}
      {/* A space, or the label reads "Production dateNeeded to publish". */}{' '}
      <Box
        component="span"
        sx={{
          ml: '2px',
          px: '6px',
          py: '1px',
          borderRadius: '4px',
          bgcolor: 'dpp.neutral',
          color: 'text.secondary',
          fontSize: 11,
          fontWeight: 600,
          verticalAlign: '1px',
          whiteSpace: 'nowrap',
        }}
      >
        {t.catalogue.neededToPublish}
      </Box>
    </>
  );
}
