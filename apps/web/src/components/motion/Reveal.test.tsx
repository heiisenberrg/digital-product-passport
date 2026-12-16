/** @vitest-environment happy-dom */
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { Reveal } from './Reveal';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Reveal', () => {
  it('shows its children when IntersectionObserver is missing', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    renderWithProviders(
      <Reveal>
        <p>Materials</p>
      </Reveal>,
    );
    expect(screen.getByText('Materials')).toBeVisible();
    expect(screen.getByText('Materials').parentElement).toHaveAttribute(
      'data-reveal',
      'in',
    );
  });

  it('keeps its children on the page while it waits to be seen', () => {
    // happy-dom's observer never reports: the element is never "in view".
    renderWithProviders(
      <Reveal as="section">
        <h2>Sustainability</h2>
      </Reveal>,
    );
    const heading = screen.getByRole('heading', { name: 'Sustainability' });
    expect(heading.parentElement?.tagName).toBe('SECTION');
    expect(heading.parentElement).toHaveAttribute('data-reveal', 'waiting');
  });
});
