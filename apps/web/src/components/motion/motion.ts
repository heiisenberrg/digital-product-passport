/**
 * The app's motion in one place: when it may play, how long it takes, its
 * easing and its keyframes. Only plain values and sx fragments, with no
 * imports, so server components (the public passport, the sign-in hero) can
 * use them as well as client ones.
 *
 * The rules: only transform and opacity move (plus a tick's stroke and a QR
 * code's clip); a one-off takes 600 ms or less and plays once; only the
 * sign-in hero repeats, slowly, and it stops within five seconds.
 */

/**
 * Where motion may play: on a screen (a printout shows everything), in a
 * browser that runs scripts, when the system doesn't ask for less motion.
 * Elsewhere every element is simply in its final state, so hidden start
 * states go in here too. theme.ts's reduce-motion rule stays as the backstop.
 *
 * `scripting: enabled` says only that the browser may run scripts, not that
 * the page's has arrived: on slow data it can take a while, or never come.
 * So a section waiting for it is shown after SCRIPT_WAIT anyway (Reveal),
 * and a figure counts only once it runs (CountUp).
 */
export const MOTION_OK =
  '@media screen and (scripting: enabled) and (prefers-reduced-motion: no-preference)';

/** How long, in ms, a section waits for the page's script before it shows. */
export const SCRIPT_WAIT = 2500;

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
  /** A tick or a QR code drawing itself. */
  draw: 450,
  /** The ring around the verified tick. */
  pulse: 600,
  /** One bar of the week chart rising. */
  bar: 360,
  /** The "Published" seal landing. */
  stamp: 450,
} as const;

/** Between one week-chart bar and the next, in ms: 7 bars end by 600. */
export const STAGGER = 40;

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
  /** A bar filling from its left end. */
  growX: keyframes('grow-x', { from: { transform: 'scaleX(0)' } }),
  /** A bar rising from its foot. */
  growY: keyframes('grow-y', { from: { transform: 'scaleY(0)' } }),
  /** Uncovered from the top down, like a print coming out. */
  drawIn: keyframes('draw-in', {
    from: { clipPath: 'inset(0 0 100% 0)' },
    to: { clipPath: 'inset(0 0 0 0)' },
  }),
  /** Lands big and faint, presses in a little, settles. */
  stamp: keyframes('stamp', {
    from: { opacity: 0, transform: 'scale(1.8)' },
    '70%': { opacity: 1, transform: 'scale(0.96)' },
  }),
  /** A slow bob, up and back. */
  float: keyframes('float', {
    '0%, 100%': { transform: 'translateY(0)' },
    '50%': { transform: 'translateY(-6px)' },
  }),
  /** A band of light down a QR code, then a long rest. */
  scan: keyframes('scan', {
    '0%': { opacity: 0, transform: 'translateY(-100%)' },
    '8%': { opacity: 1 },
    '40%': { opacity: 1, transform: 'translateY(0)' },
    '50%, 100%': { opacity: 0, transform: 'translateY(0)' },
  }),
  /** A glow wandering a little way and back. */
  drift: keyframes('drift', {
    '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
    '50%': { transform: 'translate(4%, -3%) scale(1.04)' },
  }),
  /** From a hidden start state to the element's own look. */
  shown: keyframes('shown', { to: { opacity: 1, transform: 'none' } }),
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
 * Motion that starts by itself, sits beside other content and lasts over
 * five seconds needs a way to pause it (WCAG 2.2.2). The sign-in hero's
 * stops within that time instead.
 */
export const MOTION_LIMIT = 5000;

/**
 * Repeats `keyframes` softly, as many times as fit in MOTION_LIMIT, then
 * stops: the sign-in hero only. Its keyframes end where they start, so the
 * stop shows no jump.
 */
export function loop(frames: Keyframes, durationMs: number) {
  const times = Math.max(1, Math.floor(MOTION_LIMIT / durationMs));
  return {
    ...frames.rule,
    [MOTION_OK]: {
      animation: `${frames.name} ${Math.min(durationMs, MOTION_LIMIT)}ms ease-in-out ${times}`,
    },
  };
}

/**
 * For a <Reveal>'s hidden start state, and what waits inside it: plays it to
 * the final look after SCRIPT_WAIT, as if seen. The Reveal comes from the
 * server "loading"; once the page's script runs it turns "waiting", which
 * pauses this (`animationPlayState`), so the script shows it when it's seen.
 * If the wait was over by then, it stays shown.
 */
export const SHOWN_AFTER_WAIT = {
  ...KEYFRAMES.shown.rule,
  animation: `${KEYFRAMES.shown.name} ${DURATION.reveal}ms ${EASE_OUT} ${SCRIPT_WAIT}ms forwards`,
} as const;

/**
 * For a bar inside a <Reveal>: it waits empty, then fills to its width as
 * its section comes in (Reveal marks itself `data-reveal="loading"`, then
 * "waiting", until then). A transition, not keyframes, so it starts when the
 * section does.
 */
export const FILLS_ON_REVEAL = {
  transformOrigin: 'left',
  transition: `transform ${DURATION.fill}ms ${EASE_OUT} 150ms`,
  [MOTION_OK]: {
    '[data-reveal="loading"] &, [data-reveal="waiting"] &': {
      transform: 'scaleX(0)',
      ...SHOWN_AFTER_WAIT,
    },
    '[data-reveal="waiting"] &': { animationPlayState: 'paused' },
  },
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
