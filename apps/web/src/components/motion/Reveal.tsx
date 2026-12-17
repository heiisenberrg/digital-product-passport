'use client';

import Box from '@mui/material/Box';
import type { ElementType, ReactNode } from 'react';
import { DURATION, EASE_OUT, MOTION_OK, SHOWN_AFTER_WAIT } from './motion';
import { useHydrated } from './useHydrated';
import { useInView } from './useInView';

/** How far from below a section rises, in px. */
const RISE = 16;

/**
 * Fades and rises its children into place the first time they scroll into
 * view (a tenth of the screen up from the bottom, so the motion is seen).
 *
 * A server component can wrap its markup in it: the children are still
 * rendered on the server. Until they're seen they're hidden only where motion
 * may play (motion.ts), so without scripts, with "reduce motion" or in print
 * they're simply there; screen readers have them all along. Bars inside fill
 * as it comes in (FILLS_ON_REVEAL).
 *
 * It's the page's script that sees them come in, so `data-reveal` says
 * "loading" from the server until the script runs, then "waiting" until
 * they're seen, then "in". A section still loading after 2.5 s (a phone on
 * slow data, a script that never comes) shows anyway: SHOWN_AFTER_WAIT.
 */
export function Reveal({
  children,
  delay = 0,
  as = 'div',
}: {
  children: ReactNode;
  /** In ms: to let items that come in together follow one another. */
  delay?: number;
  as?: ElementType;
}) {
  const [ref, inView] = useInView<HTMLElement>({
    rootMargin: '0px 0px -10% 0px',
  });
  const hydrated = useHydrated();
  const ease = `${DURATION.reveal}ms ${EASE_OUT} ${delay}ms`;
  return (
    <Box
      component={as}
      ref={ref}
      data-reveal={inView ? 'in' : hydrated ? 'waiting' : 'loading'}
      sx={{
        transition: `opacity ${ease}, transform ${ease}`,
        [MOTION_OK]: {
          '&[data-reveal="loading"], &[data-reveal="waiting"]': {
            opacity: 0,
            transform: `translateY(${RISE}px)`,
            ...SHOWN_AFTER_WAIT,
          },
          '&[data-reveal="waiting"]': { animationPlayState: 'paused' },
        },
      }}
    >
      {children}
    </Box>
  );
}
