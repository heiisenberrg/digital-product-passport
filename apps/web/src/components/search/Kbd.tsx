import Box from '@mui/material/Box';
import type { ReactNode } from 'react';

/** A key on the keyboard, as a hint shows it: ↑, Enter, Esc. */
export function Kbd({ children }: { children: ReactNode }) {
  return (
    <Box
      component="kbd"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: 22,
        height: 22,
        px: '5px',
        borderRadius: '5px',
        border: 1,
        borderColor: 'dpp.borderStrong',
        bgcolor: 'background.paper',
        fontFamily:
          'var(--font-mono), "IBM Plex Mono", ui-monospace, monospace',
        fontSize: 11,
        color: 'dpp.textBody',
      }}
    >
      {children}
    </Box>
  );
}
