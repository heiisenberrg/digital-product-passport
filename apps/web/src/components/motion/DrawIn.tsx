'use client';

import Box from '@mui/material/Box';
import { type ReactNode, useState } from 'react';
import { DURATION, KEYFRAMES, MOTION_OK, play } from './motion';

/** Before its image arrives: covered, so the draw-in starts from nothing. */
const WAITING = { [MOTION_OK]: { clipPath: 'inset(0 0 100% 0)' } };

/**
 * Draws its image in from the top, like a print coming out, once the image
 * has loaded: a new QR code takes a moment to arrive, and drawing in an empty
 * box would be wasted. Without motion it simply appears when it loads.
 */
export function DrawIn({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const show = () => setLoaded(true);
  return (
    <Box
      // An image's load (or error) event doesn't bubble, but it does pass
      // through its ancestors on the way down: the capture phase.
      onLoadCapture={show}
      onErrorCapture={show}
      sx={loaded ? play(KEYFRAMES.drawIn, DURATION.draw) : WAITING}
    >
      {children}
    </Box>
  );
}
