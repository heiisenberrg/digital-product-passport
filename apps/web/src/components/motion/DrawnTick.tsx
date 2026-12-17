import Box from '@mui/material/Box';
import { DURATION, KEYFRAMES, play } from './motion';

/**
 * The "Verified Product" tick, drawn as one stroke so it can draw itself
 * once as the page opens. Without motion it's simply there. Pure CSS, so it
 * renders on the server with the rest of the passport.
 */
export function DrawnTick({
  size = 15,
  animate = true,
}: {
  size?: number;
  /** False shows it drawn straight away. */
  animate?: boolean;
}) {
  return (
    <Box
      component="svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      sx={{
        display: 'block',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: '2.5',
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        '& path': {
          strokeDasharray: '1',
          ...(animate && play(KEYFRAMES.draw, DURATION.draw, 150)),
        },
      }}
    >
      {/* pathLength 1: the dash maths in motion.ts is the same for any path. */}
      <path d="M4.5 12.5l5 5L19.5 7" pathLength={1} />
    </Box>
  );
}
