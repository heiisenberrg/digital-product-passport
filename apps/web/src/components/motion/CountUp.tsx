'use client';

import Box from '@mui/material/Box';
import { useEffect, useRef, useState } from 'react';
import { formatsFor } from '@/i18n/format';
import { useLocale } from '@/i18n/I18nProvider';
import type { Locale } from '@/i18n/locale';
import { DURATION, MOTION_OK } from './motion';
import { useHydrated } from './useHydrated';
import { useInView } from './useInView';

/**
 * A number that counts up from zero the first time it comes into view.
 *
 * The page's text only ever holds the final number, formatted as everywhere
 * else, so screen readers, copying and tests never meet one halfway. The
 * counting digits are a stand-in laid over it while it counts: an empty span
 * that CSS draws from its `data-count`, hidden from screen readers, and shown
 * only where motion may play (motion.ts). With "reduce motion", or without
 * requestAnimationFrame, nothing counts and the final number just shows.
 * Nor does it count before the page's script runs: the server's HTML holds
 * the final number, all a page whose script never comes will show.
 *
 * Numbers are written in the interface's language ("1,234.5" · "1.234,5").
 * The public passport is rendered on the server in the visitor's language
 * and says which with `locale`; elsewhere it is the switch's.
 */
export function CountUp({
  value,
  locale,
  animate = true,
  maximumFractionDigits = 2,
  durationMs = DURATION.count,
}: {
  value: number;
  /** The language to write the number in; the switch's when left out. */
  locale?: Locale;
  /** False shows the number straight away: a page the user came back to. */
  animate?: boolean;
  /** The most decimals counted in; never more than the final number has. */
  maximumFractionDigits?: number;
  durationMs?: number;
}) {
  const chosen = useLocale();
  const formatNumber = formatsFor(locale ?? chosen).number;
  const [ref, inView] = useInView<HTMLSpanElement>();
  const hydrated = useHydrated();
  // From 0 to 1 over the count; at 1 the stand-in is gone.
  const [progress, setProgress] = useState(animate ? 0 : 1);
  // Counted once, for good. Next hides a page you leave and shows it again
  // with its state, re-running its effects: a ref is kept through that, so
  // the effect knows not to count again.
  const counted = useRef(false);

  useEffect(() => {
    if (counted.current || !animate || !inView || !canCount()) return;
    let start: number | undefined;
    let frame = requestAnimationFrame(function step(now) {
      start ??= now;
      const next = Math.min(1, (now - start) / durationMs);
      setProgress(next);
      if (next < 1) frame = requestAnimationFrame(step);
      else counted.current = true;
    });
    return () => cancelAnimationFrame(frame);
  }, [animate, inView, durationMs]);

  // No longer to animate (the page's arrival is over) before it counted, as
  // a figure still below the fold: the final number shows.
  const counting = hydrated && animate && progress < 1;
  return (
    <Box
      component="span"
      ref={ref}
      sx={{ position: 'relative', display: 'inline-block' }}
    >
      <Box
        component="span"
        sx={counting ? { [MOTION_OK]: { opacity: 0 } } : undefined}
      >
        {formatNumber(value)}
      </Box>
      {counting && (
        <Box
          component="span"
          aria-hidden
          data-count={formatNumber(
            countAt(value, progress, maximumFractionDigits),
          )}
          sx={STAND_IN}
        />
      )}
    </Box>
  );
}

/** Over the final number, its width already kept; drawn only with motion. */
const STAND_IN = {
  position: 'absolute',
  left: 0,
  top: 0,
  display: 'none',
  whiteSpace: 'nowrap',
  '&::after': { content: 'attr(data-count)' },
  [MOTION_OK]: { display: 'block' },
} as const;

/** Counting needs animation frames, and a system that allows motion. */
function canCount(): boolean {
  return (
    typeof requestAnimationFrame === 'function' &&
    typeof matchMedia === 'function' &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * The count `progress` of the way through, easing out (fast, then slowing
 * onto the number), rounded to the final number's decimals: 86 counts in
 * whole numbers, 14.2 in tenths.
 */
function countAt(value: number, progress: number, maxDecimals: number) {
  const decimals = Math.min(
    maxDecimals,
    (String(value).split('.')[1] ?? '').length,
  );
  const scale = 10 ** decimals;
  const eased = 1 - (1 - progress) ** 3;
  return Math.round(value * eased * scale) / scale;
}
