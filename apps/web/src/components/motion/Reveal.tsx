'use client';

import Box from '@mui/material/Box';
import type { ElementType, ReactNode } from 'react';
import { DURATION, EASE_OUT, MOTION_OK } from './motion';
import { useInView } from './useInView';

/** How far from below a section rises, in px. */
const RISE = 16;

/**
 * Fades and rises its children into place the first time they scroll into
 * view (a tenth of the screen up from the bottom, so the motion is seen).
 *
 * A server component can wrap its markup in it: the children are still
 * rendered on the server. Until they're seen they're hidden only where motion
 * may play (motion.ts), so without scripts or with "reduce motion" they're
 * simply there; screen readers have them all along. Bars inside fill as it
 * comes in (FILLS_ON_REVEAL).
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
  const ease = `${DURATION.reveal}ms ${EASE_OUT} ${delay}ms`;
  return (
    <Box
      component={as}
      ref={ref}
      data-reveal={inView ? 'in' : 'waiting'}
      sx={{
        transition: `opacity ${ease}, transform ${ease}`,
        [MOTION_OK]: {
          '&[data-reveal="waiting"]': {
            opacity: 0,
            transform: `translateY(${RISE}px)`,
          },
        },
      }}
    >
      {children}
    </Box>
  );
}
