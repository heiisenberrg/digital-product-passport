/** @vitest-environment happy-dom */
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { LanguageSwitch } from './LanguageSwitch';

const refresh = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh }),
}));

/** Each button's name: what it shows, then the language in full. */
const ENGLISH = 'EN, English';
const ITALIAN = 'IT, Italiano';

beforeEach(() => {
  refresh.mockReset();
});

describe('LanguageSwitch', () => {
  it('shows English as chosen by default', () => {
    renderWithProviders(<LanguageSwitch variant="sidebar" />);

    expect(screen.getByRole('group', { name: 'Language' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: ENGLISH })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: ITALIAN })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('names each button starting with what it shows', () => {
    // WCAG 2.5.3, label in name: saying "click IT" to voice control finds it.
    renderWithProviders(<LanguageSwitch variant="sidebar" />);

    for (const button of screen.getAllByRole('button')) {
      const shown = button.textContent ?? '';
      expect(shown).not.toBe('');
      expect(button.getAttribute('aria-label')).toMatch(
        new RegExp(`^${shown}\\b`),
      );
    }
  });

  it('switches to Italian in place and refreshes the server parts once', async () => {
    const { user } = renderWithProviders(<LanguageSwitch variant="surface" />);

    await user.click(screen.getByRole('button', { name: ITALIAN }));

    expect(screen.getByRole('group', { name: 'Lingua' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: ITALIAN })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: ENGLISH })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('does nothing when the language is already on', async () => {
    const { user } = renderWithProviders(<LanguageSwitch variant="sidebar" />, {
      locale: 'it',
    });

    await user.click(screen.getByRole('button', { name: ITALIAN }));

    expect(refresh).not.toHaveBeenCalled();
  });

  it('marks each language so screen readers pronounce it', () => {
    renderWithProviders(<LanguageSwitch variant="sidebar" />);

    expect(screen.getByRole('button', { name: ENGLISH })).toHaveAttribute(
      'lang',
      'en',
    );
    expect(screen.getByRole('button', { name: ITALIAN })).toHaveAttribute(
      'lang',
      'it',
    );
  });
});
