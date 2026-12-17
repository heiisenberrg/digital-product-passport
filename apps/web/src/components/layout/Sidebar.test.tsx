/** @vitest-environment happy-dom */
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, renderWithProviders } from '@/test/render';
import { Sidebar } from './Sidebar';

vi.mock('next/navigation', () => ({
  usePathname: () => '/products',
  useRouter: () => ({ refresh: vi.fn() }),
}));

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      jsonResponse(200, {
        id: 'u1',
        email: 'ada@example.test',
        name: 'Ada Rossi',
        role: 'ADMIN',
        organization: { id: 'o1', name: 'Nordvik Outdoor' },
      }),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Sidebar in Italian', () => {
  it('names the links, the theme and the role in Italian', async () => {
    renderWithProviders(<Sidebar />, { locale: 'it' });

    const nav = screen.getByRole('navigation', { name: 'Principale' });
    expect(
      within(nav).getByRole('list', { name: 'Area di lavoro' }),
    ).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Prodotti' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(
      within(nav).getByRole('link', { name: 'Impostazioni' }),
    ).toBeInTheDocument();
    // Administrators see the Administration group once the user is known.
    expect(
      await within(nav).findByRole('link', { name: 'Organizzazione' }),
    ).toBeInTheDocument();

    const theme = screen.getByRole('group', { name: 'Tema' });
    expect(theme.textContent).toBe('');
    for (const name of ['Chiaro', 'Scuro']) {
      expect(within(theme).getByRole('button', { name })).toBeInTheDocument();
    }
    expect(screen.getByRole('group', { name: 'Lingua' }).parentElement).toBe(
      theme.parentElement,
    );
    expect(screen.queryByText('Passaporti attivi')).not.toBeInTheDocument();
    expect(screen.getByText('Amministratore')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Esci' })).toBeInTheDocument();
  });
});
