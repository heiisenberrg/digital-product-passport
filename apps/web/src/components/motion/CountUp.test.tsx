/** @vitest-environment happy-dom */
import { act, render, screen } from '@testing-library/react';
import { Activity } from 'react';
import { renderToString } from 'react-dom/server';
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

  it('shows the final number at once when it isn’t to animate', () => {
    stubMotion({ reduce: false });
    const { container } = render(<CountUp value={1284} animate={false} />);

    expect(frames).toHaveLength(0);
    expect(container.querySelector('[data-count]')).toBeNull();
    expect(screen.getByText('1,284')).toBeInTheDocument();
  });

  it('writes the number in the language it is given', () => {
    stubMotion({ reduce: false });
    const { container } = render(<CountUp value={1284.5} locale="it" />);

    frameAt(0);
    frameAt(300);
    // Counting and final number both in Italian: "1.123,9" and "1.284,5".
    expect(container.querySelector('[data-count]')).toHaveAttribute(
      'data-count',
      '1.123,9',
    );
    expect(screen.getByText('1.284,5')).toBeInTheDocument();
  });

  it('counts once, even when Next hides its page and shows it again', () => {
    stubMotion({ reduce: false });
    // Next hides a page the user leaves, in an Activity, and shows it again
    // with its state on their return; its effects run again.
    const page = (shown: boolean) => (
      <Activity mode={shown ? 'visible' : 'hidden'}>
        <CountUp value={86} />
      </Activity>
    );
    const { container, rerender } = render(page(true));
    frameAt(0);
    frameAt(600);
    expect(container.querySelector('[data-count]')).toBeNull();

    rerender(page(false));
    rerender(page(true));

    expect(frames).toHaveLength(0);
    expect(container.querySelector('[data-count]')).toBeNull();
    expect(screen.getByText('86')).toBeInTheDocument();
  });

  it('comes from the server as the final number, and counts once its script runs', () => {
    stubMotion({ reduce: false });
    // The server's HTML is all a page whose script is slow, or never comes,
    // will show: the number itself, not a counter at 0.
    const container = document.createElement('div');
    container.innerHTML = renderToString(<CountUp value={14.2} />);
    document.body.append(container);
    expect(container.querySelector('[data-count]')).toBeNull();
    expect(container).toHaveTextContent('14.2');

    const consoleError = vi.spyOn(console, 'error');
    render(<CountUp value={14.2} />, { container, hydrate: true });

    expect(container.querySelector('[data-count]')).toHaveAttribute(
      'data-count',
      '0',
    );
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('shows the final number when its page’s motion ends before it counted', () => {
    stubMotion({ reduce: false });
    // Waiting below the fold, say, while the rest of the page arrived.
    const { container, rerender } = render(<CountUp value={86} />);
    expect(container.querySelector('[data-count]')).toHaveAttribute(
      'data-count',
      '0',
    );

    rerender(<CountUp value={86} animate={false} />);

    expect(container.querySelector('[data-count]')).toBeNull();
    expect(screen.getByText('86')).toBeInTheDocument();
  });
});
