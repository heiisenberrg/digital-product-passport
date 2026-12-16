import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { DURATION, KEYFRAMES, play } from '@/components/motion/motion';

export interface BarRow {
  key: string;
  label: ReactNode;
  /** What the number reads, e.g. "1,284" or "28%". */
  value: string;
  /** How much of the track the bar fills, 0 to 1. */
  fraction: number;
  /** The leader's bar, in the accent colour. */
  highlight?: boolean;
  /** A code such as it-IT, in the mono face. */
  mono?: boolean;
}

/**
 * Labelled rows, each with its number and a bar under it: "Most viewed
 * products" and the breakdowns. The bars are drawn only; the number says it.
 * A ranking (the dashboard's "1 · Arctic Trail Shell Jacket") is an ordered
 * list, its labels a little bolder.
 */
export function BarList({
  rows,
  ranked = false,
  grow = false,
}: {
  rows: BarRow[];
  ranked?: boolean;
  /** The bars fill from the left once, as the list appears (the dashboard). */
  grow?: boolean;
}) {
  return (
    <Box
      component={ranked ? 'ol' : 'ul'}
      sx={{
        m: 0,
        p: 0,
        listStyle: 'none',
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
      }}
    >
      {rows.map((row) => (
        <Box
          component="li"
          key={row.key}
          sx={{ display: 'flex', flexDirection: 'column', gap: '5px' }}
        >
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 3,
              fontSize: 14,
            }}
          >
            <Typography
              component="span"
              variant={row.mono ? 'mono' : undefined}
              sx={{
                fontSize: row.mono ? 13 : 14,
                fontWeight: ranked ? 500 : undefined,
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {row.label}
            </Typography>
            <Typography component="span" variant="mono" sx={{ flex: 'none' }}>
              {row.value}
            </Typography>
          </Box>
          <Box
            aria-hidden="true"
            sx={{
              height: 6,
              borderRadius: '3px',
              bgcolor: 'dpp.progressTrack',
            }}
          >
            <Box
              sx={{
                height: '100%',
                width: `${Math.min(1, Math.max(0, row.fraction)) * 100}%`,
                borderRadius: '3px',
                bgcolor: row.highlight ? 'dpp.chartHighlight' : 'dpp.chartBar',
                transformOrigin: 'left',
                ...(grow && play(KEYFRAMES.growX, DURATION.fill)),
              }}
            />
          </Box>
        </Box>
      ))}
    </Box>
  );
}
