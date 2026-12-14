import Box from '@mui/material/Box';
import type { ReactNode } from 'react';

type Tone = 'neutral' | 'draft' | 'withdrawn';

const TONES = {
  neutral: { bgcolor: 'dpp.neutral', color: 'text.primary' },
  draft: { bgcolor: 'dpp.draftBg', color: 'dpp.draftText' },
  withdrawn: { bgcolor: 'dpp.errorTint', color: 'dpp.errorStrong' },
} as const;

/**
 * The design's status chip: a dot and a short label, e.g. "Draft" or
 * "Published · v3". The colour backs up the word; it never replaces it.
 */
export function StatusPill({
  tone,
  children,
}: {
  tone: Tone;
  children: ReactNode;
}) {
  return (
    <Box
      component="span"
      sx={{
        ...TONES[tone],
        display: 'inline-flex',
        alignItems: 'center',
        gap: 1.5,
        px: '10px',
        py: '3px',
        borderRadius: '999px',
        fontSize: 12,
        fontWeight: 600,
        lineHeight: '18px',
        whiteSpace: 'nowrap',
      }}
    >
      <Box
        component="span"
        aria-hidden
        sx={{
          width: '6px',
          height: '6px',
          borderRadius: '3px',
          bgcolor: 'currentColor',
        }}
      />
      {children}
    </Box>
  );
}
