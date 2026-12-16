/** @vitest-environment happy-dom */
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CountUp } from './CountUp';

/** The frames asked for and not yet run. */
let frames: FrameRequestCallback[];

/** Runs the waiting frame as if the browser drew it `at` ms. */
function frameAt(at: number) {
  const next = frames.shift();
  if (next) act(() => next(at));
}

function stubMotion({ reduce }: { reduce: boolean }) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduce && query === '(prefers-reduced-motion: reduce)',
  }));
}

beforeEach(() => {
  frames = [];
  // In view at once: no observer to wait for.
  vi.stubGlobal('IntersectionObserver', undefined);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('CountUp', () => {
  it('shows the final number at once with “reduce motion”', () => {
    stubMotion({ reduce: true });
    const { container } = render(<CountUp value={14.2} />);

    expect(screen.getAllByText('14.2')).toHaveLength(1);
    expect(frames).toHaveLength(0);
    // The counter, never shown here, is hidden from screen readers anyway.
    expect(container.querySelector('[data-count]')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it('counts up beside the final number, which stays the only text', () => {
    stubMotion({ reduce: false });
    const { container } = render(<CountUp value={14.2} durationMs={600} />);
    const counter = () => container.querySelector('[data-count]');

    frameAt(1000);
    expect(counter()).toHaveAttribute('data-count', '0');
    frameAt(1300);
    // Halfway in time, most of the way there (it eases out), in tenths.
    expect(counter()).toHaveAttribute('data-count', '12.4');
    expect(counter()).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getAllByText('14.2')).toHaveLength(1);

    frameAt(1600);
    expect(counter()).toBeNull();
    expect(screen.getAllByText('14.2')).toHaveLength(1);
  });

  it('counts whole numbers in whole steps, formatted', () => {
    stubMotion({ reduce: false });
    const { container } = render(<CountUp value={1284} />);

    frameAt(0);
    frameAt(300);
    expect(container.querySelector('[data-count]')).toHaveAttribute(
      'data-count',
      '1,124',
    );
    expect(screen.getByText('1,284')).toBeInTheDocument();
  });
});
