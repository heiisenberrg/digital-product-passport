/** @vitest-environment happy-dom */
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useInView } from './useInView';

afterEach(() => {
  vi.unstubAllGlobals();
});

function Probe() {
  const [ref, inView] = useInView<HTMLDivElement>();
  return <div ref={ref}>{inView ? 'in view' : 'not yet'}</div>;
}

describe('useInView', () => {
  it('is true at once without IntersectionObserver', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    render(<Probe />);
    expect(screen.getByText('in view')).toBeInTheDocument();
  });

  it('turns true when the element comes into view, then stops watching', () => {
    let report: (entries: { isIntersecting: boolean }[]) => void = () => {};
    const disconnect = vi.fn();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: typeof report) {
          report = callback;
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    render(<Probe />);
    expect(screen.getByText('not yet')).toBeInTheDocument();

    act(() => report([{ isIntersecting: false }]));
    expect(screen.getByText('not yet')).toBeInTheDocument();

    act(() => report([{ isIntersecting: true }]));
    expect(screen.getByText('in view')).toBeInTheDocument();
    expect(disconnect).toHaveBeenCalled();
  });
});
