/**
 * The app's motion in one place: when it may play, how long it takes, its
 * easing and its keyframes. Only plain values and sx fragments, with no
 * imports, so server components (the public passport, the sign-in hero) can
 * use them as well as client ones.
 *
 * The rules: only transform and opacity move (plus a tick's stroke and a QR
 * code's clip); a one-off takes 600 ms or less and plays once; only the
 * sign-in hero loops, slowly.
 */

/**
 * Where motion may play: scripts run (so nothing waits for JavaScript that
 * never comes) and the system doesn't ask for less motion. Elsewhere every
 * element is simply in its final state, so hidden start states go in here
 * too. theme.ts's reduce-motion rule stays as the backstop.
 */
export const MOTION_OK =
  '@media (scripting: enabled) and (prefers-reduced-motion: no-preference)';

/** Quick to start, gentle to land: things arrive rather than bounce. */
export const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** How long each one-off takes, in ms: none over 600. */
export const DURATION = {
  /** A section fading and rising into place. */
  reveal: 500,
  /** A number counting up. */
  count: 600,
  /** A bar filling to its value. */
  fill: 600,
  /** A tick drawing itself. */
  draw: 450,
  /** The ring around the verified tick. */
  pulse: 600,
} as const;

type Frames = Record<string, Record<string, string | number>>;

/**
 * A named CSS @keyframes rule. `rule` is an sx fragment that defines it (the
 * styling engine lifts it out to the top level); `name` goes in `animation`.
 * Names start with "dpp-": keyframes are global.
 */
function keyframes(name: string, frames: Frames) {
  return {
    name: `dpp-${name}`,
    rule: { [`@keyframes dpp-${name}`]: frames },
  };
}

export type Keyframes = ReturnType<typeof keyframes>;

export const KEYFRAMES = {
  /** A stroke drawing itself: its path has pathLength 1. */
  draw: keyframes('draw', { from: { strokeDashoffset: '1' } }),
  /** A ring swelling out of its circle as it fades. */
  pulse: keyframes('pulse', {
    from: { opacity: 0.5, transform: 'scale(1)' },
    to: { opacity: 0, transform: 'scale(1.9)' },
  }),
};

/**
 * Plays `keyframes` once, after `delayMs`, where motion may play. `both`
 * holds the first frame through the delay and the last one after.
 */
export function play(frames: Keyframes, durationMs: number, delayMs = 0) {
  return {
    ...frames.rule,
    [MOTION_OK]: {
      animation: `${frames.name} ${durationMs}ms ${EASE_OUT} ${delayMs}ms both`,
    },
  };
}

/**
 * For a bar inside a <Reveal>: it waits empty, then fills to its width as
 * its section comes in (Reveal marks itself `data-reveal="waiting"` until
 * then). A transition, not keyframes, so it starts when the section does.
 */
export const FILLS_ON_REVEAL = {
  transformOrigin: 'left',
  transition: `transform ${DURATION.fill}ms ${EASE_OUT} 150ms`,
  [MOTION_OK]: { '[data-reveal="waiting"] &': { transform: 'scaleX(0)' } },
} as const;

/**
 * A ring in `color` that swells out of a round element once and fades, after
 * `delayMs`. Invisible without motion. Makes the element its anchor.
 */
export function pulseRing(color: string, delayMs: number) {
  return {
    position: 'relative',
    '&::after': {
      content: '""',
      position: 'absolute',
      inset: 0,
      borderRadius: 'inherit',
      border: '2px solid',
      borderColor: color,
      opacity: 0,
      ...play(KEYFRAMES.pulse, DURATION.pulse, delayMs),
    },
  } as const;
}
