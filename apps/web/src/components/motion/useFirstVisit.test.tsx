/** @vitest-environment happy-dom */
import { act, render, screen } from '@testing-library/react';
import { Activity, StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ARRIVAL_MS, useFirstVisit } from './useFirstVisit';

/** Says whether its page is arriving, as the dashboard asks. */
function Page({ name, ready = true }: { name: string; ready?: boolean }) {
  return <p>{useFirstVisit(name, ready) ? 'arriving' : 'still'}</p>;
}

/**
 * The page as Next shows it: inside an Activity, which hides it (with its
 * state) when the user goes to another page, and shows it on their return.
 */
function Route({ name, shown }: { name: string; shown: boolean }) {
  return (
    <Activity mode={shown ? 'visible' : 'hidden'}>
      <Page name={name} />
    </Activity>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useFirstVisit', () => {
  it('is arriving on the first visit, until its motion has played', () => {
    render(<Page name="first-page" />);
    expect(screen.getByText('arriving')).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(ARRIVAL_MS));
    expect(screen.getByText('still')).toBeInTheDocument();
  });

  it('stays still when Next hides the page and shows it again', () => {
    const { rerender } = render(<Route name="kept-page" shown />);
    act(() => vi.advanceTimersByTime(ARRIVAL_MS));

    // Another page, then back: the same page, its state kept.
    rerender(<Route name="kept-page" shown={false} />);
    rerender(<Route name="kept-page" shown />);

    expect(screen.getByText('still')).toBeInTheDocument();
  });

  it('stays still when the page comes back new, after Next dropped it', () => {
    const first = render(<Page name="dropped-page" />);
    act(() => vi.advanceTimersByTime(ARRIVAL_MS));
    first.unmount();

    render(<Page name="dropped-page" />);
    expect(screen.getByText('still')).toBeInTheDocument();
  });

  it('waits for the page to be ready before its motion’s time starts', () => {
    const { rerender } = render(<Page name="loading-page" ready={false} />);
    act(() => vi.advanceTimersByTime(ARRIVAL_MS * 3));
    expect(screen.getByText('arriving')).toBeInTheDocument();

    rerender(<Page name="loading-page" ready />);
    act(() => vi.advanceTimersByTime(ARRIVAL_MS));
    expect(screen.getByText('still')).toBeInTheDocument();
  });

  it('still arrives under Strict Mode, which runs effects twice in development', () => {
    render(
      <StrictMode>
        <Page name="strict-page" />
      </StrictMode>,
    );
    expect(screen.getByText('arriving')).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(ARRIVAL_MS));
    expect(screen.getByText('still')).toBeInTheDocument();
  });

  it('counts each page on its own', () => {
    render(<Page name="one-page" />);
    act(() => vi.advanceTimersByTime(ARRIVAL_MS));

    render(<Page name="other-page" />);
    expect(screen.getByText('arriving')).toBeInTheDocument();
  });
});
