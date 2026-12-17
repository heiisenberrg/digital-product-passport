/** @vitest-environment happy-dom */
import { isInaccessible, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { cssOf } from '@/test/css';
import { MOTION_OK } from './motion';
import { Stamp } from './Stamp';

describe('Stamp', () => {
  it('shows its word beside a tick, out of screen readers’ way', () => {
    render(<Stamp>Published</Stamp>);
    const seal = screen.getByText('Published');

    expect(seal.querySelector('svg')).not.toBeNull();
    // Decoration: the words beside it say the same.
    expect(isInaccessible(seal)).toBe(true);
  });

  it('lands a moment after it appears, only where motion may play', () => {
    render(<Stamp>Published</Stamp>);
    const css = cssOf(screen.getByText('Published'));

    expect(css).toContainEqual(
      expect.stringMatching(/animation:dpp-stamp 450ms [^;]* 250ms both/),
    );
    // With "reduce motion", or printed, it's simply there: no animation and
    // nothing faint outside motion's media query.
    for (const rule of css.filter((rule) => !rule.startsWith(MOTION_OK))) {
      expect(rule).not.toContain('animation');
      expect(rule).not.toContain('opacity');
    }
  });

  it('takes the delay it is given', () => {
    render(<Stamp delayMs={0}>Published</Stamp>);

    expect(cssOf(screen.getByText('Published'))).toContainEqual(
      expect.stringMatching(/animation:dpp-stamp 450ms [^;]* 0ms both/),
    );
  });
});
