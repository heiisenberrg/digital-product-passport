/** @vitest-environment happy-dom */
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { SignInHero } from './SignInHero';

/**
 * Every `animation` the page's CSS declares, as [name, total ms]: its
 * duration times its iteration count (Infinity for `infinite`), plus its
 * delay. A DOM in Node runs no animations, so the test reads the CSS.
 */
function animations(): [string, number][] {
  const css = [...document.querySelectorAll('style')]
    .map((style) => style.textContent ?? '')
    .join('\n');
  return [...css.matchAll(/animation:([^;}]+)/g)].map(([, value]) => {
    // Drop easing functions such as cubic-bezier(0.22, 1, 0.36, 1) first:
    // their numbers aren't iteration counts.
    const tokens = value!
      .replace(/[\w-]+\([^)]*\)/g, '')
      .trim()
      .split(/\s+/);
    const [duration = 0, delay = 0] = tokens
      .filter((token) => /^\d+(\.\d+)?m?s$/.test(token))
      .map((token) =>
        token.endsWith('ms') ? parseFloat(token) : parseFloat(token) * 1000,
      );
    const count = tokens.find(
      (token) => token === 'infinite' || /^\d+(\.\d+)?$/.test(token),
    );
    const times = count === 'infinite' ? Infinity : Number(count ?? 1);
    return [tokens[0]!, duration * times + delay];
  });
}

describe('SignInHero', () => {
  it('stops all its motion within five seconds, so nothing needs a pause button', () => {
    renderWithProviders(<SignInHero />);

    const found = animations();
    expect(found.length).toBeGreaterThan(0);
    for (const [name, total] of found) {
      expect(total, name).toBeLessThanOrEqual(5000);
    }
  });
});
