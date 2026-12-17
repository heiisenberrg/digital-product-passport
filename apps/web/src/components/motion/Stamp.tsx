import CheckOutlined from '@mui/icons-material/CheckOutlined';
import Box from '@mui/material/Box';
import type { ReactNode } from 'react';
import { DURATION, KEYFRAMES, play } from './motion';

/**
 * A label pressed on like an ink seal: it lands big and faint, then settles,
 * slightly askew. Publishing's "Published". Without motion it's simply there.
 *
 * Decoration: it repeats what the words beside it say ("Version 3 is
 * live"), so screen readers skip it rather than hear the news twice.
 */
export function Stamp({
  children,
  delayMs = 250,
}: {
  children: ReactNode;
  delayMs?: number;
}) {
  return (
    <Box
      component="span"
      aria-hidden
      sx={{
        alignSelf: 'flex-start',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 1,
        px: 2.5,
        py: 1,
        border: 2,
        borderRadius: '6px',
        color: 'dpp.link',
        fontSize: 12,
        fontWeight: 700,
        lineHeight: '16px',
        letterSpacing: '0.12em',
        textTransform: 'uppercase',
        // `rotate` apart from `transform`, which the keyframes own.
        rotate: '-4deg',
        ...play(KEYFRAMES.stamp, DURATION.stamp, delayMs),
      }}
    >
      <CheckOutlined aria-hidden sx={{ fontSize: 16 }} />
      {children}
    </Box>
  );
}
