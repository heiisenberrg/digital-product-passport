/** @vitest-environment happy-dom */
import Box from '@mui/material/Box';
import { render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cssOf } from '@/test/css';
import { renderWithProviders } from '@/test/render';
import { FILLS_ON_REVEAL, MOTION_OK } from './motion';
import { Reveal } from './Reveal';

afterEach(() => {
  vi.unstubAllGlobals();
  // What fromServer put in the page, which no render will clean up.
  document.body.replaceChildren();
});

/** A section with a bar inside, as the public passport has them. */
const SECTION = (
  <Reveal>
    <p>Materials</p>
    <Box component="span" data-testid="bar" sx={FILLS_ON_REVEAL} />
  </Reveal>
);

/**
 * The section as the server sends it, in the page, its script not run.
 * Emotion writes its CSS only as it renders in the browser: a copy rendered
 * aside writes the rules for the same classes.
 */
function fromServer() {
  const container = document.createElement('div');
  container.innerHTML = renderToString(SECTION);
  document.body.append(container);
  render(SECTION, { container: document.createElement('div') });
  return container;
}

/** The rules that hide `element` (or empty its bar) while it waits. */
function hiding(element: Element) {
  return cssOf(element).filter(
    (rule) => rule.includes('opacity:0') || rule.includes('scaleX(0)'),
  );
}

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

  it('comes from the server hidden, and shows after a while if its script never runs', () => {
    const container = fromServer();
    const reveal = container.firstElementChild!;
    const bar = within(container).getByTestId('bar');

    expect(reveal).toHaveAttribute('data-reveal', 'loading');
    // Hidden, and the bar empty, only where motion may play; each wait ends
    // after 2.5 s anyway, played like a reveal. (Only a browser runs it.)
    for (const element of [reveal, bar]) {
      const rules = hiding(element);
      expect(rules.length).toBeGreaterThan(0);
      for (const rule of rules) {
        expect(rule.startsWith(MOTION_OK)).toBe(true);
        expect(rule).toContain('[data-reveal="loading"]');
        expect(rule).toMatch(/animation:dpp-shown 500ms [^;]* 2500ms forwards/);
      }
    }
  });

  it('pauses that wait once its script runs: it shows the section when seen', () => {
    const container = fromServer();
    const consoleError = vi.spyOn(console, 'error');
    render(SECTION, { container, hydrate: true });
    const reveal = container.firstElementChild!;

    expect(reveal).toHaveAttribute('data-reveal', 'waiting');
    for (const element of [reveal, within(container).getByTestId('bar')]) {
      expect(cssOf(element)).toContainEqual(
        expect.stringMatching(
          /\[data-reveal="waiting"\][^{,]*\{[^}]*animation-play-state:paused/,
        ),
      );
    }
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('hides nothing on paper: printed before scrolling, every section is there', () => {
    const container = fromServer();
    const rules = [
      ...hiding(container.firstElementChild!),
      ...hiding(within(container).getByTestId('bar')),
    ];

    expect(rules.length).toBeGreaterThan(0);
    for (const rule of rules) expect(rule).toMatch(/^@media screen and /);
  });
});
