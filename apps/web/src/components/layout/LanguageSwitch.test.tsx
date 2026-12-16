/** @vitest-environment happy-dom */
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { LanguageSwitch } from './LanguageSwitch';

const refresh = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh }),
}));

beforeEach(() => {
  refresh.mockReset();
});

describe('LanguageSwitch', () => {
  it('shows English as chosen by default', () => {
    renderWithProviders(<LanguageSwitch variant="sidebar" />);

    expect(screen.getByRole('group', { name: 'Language' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Italiano' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('switches to Italian in place and refreshes the server parts once', async () => {
    const { user } = renderWithProviders(<LanguageSwitch variant="surface" />);

    await user.click(screen.getByRole('button', { name: 'Italiano' }));

    expect(screen.getByRole('group', { name: 'Lingua' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Italiano' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('does nothing when the language is already on', async () => {
    const { user } = renderWithProviders(<LanguageSwitch variant="sidebar" />, {
      locale: 'it',
    });

    await user.click(screen.getByRole('button', { name: 'Italiano' }));

    expect(refresh).not.toHaveBeenCalled();
  });

  it('marks each language so screen readers pronounce it', () => {
    renderWithProviders(<LanguageSwitch variant="sidebar" />);

    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute(
      'lang',
      'en',
    );
    expect(screen.getByRole('button', { name: 'Italiano' })).toHaveAttribute(
      'lang',
      'it',
    );
  });
});
