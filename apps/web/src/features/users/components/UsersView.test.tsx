/** @vitest-environment happy-dom */
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, renderWithProviders } from '@/test/render';
import { UsersView } from './UsersView';

// One URL for the whole test: the search lives in it.
const navigation = vi.hoisted(() => ({
  params: new URLSearchParams(),
  replace: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: navigation.replace }),
  usePathname: () => '/users',
  useSearchParams: () => navigation.params,
}));

const ME = {
  id: 'u1',
  email: 'elena.rossi@nordvik.example',
  name: 'Elena Rossi',
  role: 'ADMIN',
  organization: { id: 'o1', name: 'Nordvik Outdoor' },
};

// Signed in on 2 March 2026 at midday UTC: the same day in any time zone.
const USERS = [
  {
    id: ME.id,
    name: ME.name,
    email: ME.email,
    role: 'ADMIN',
    isActive: true,
    lastLoginAt: null,
    createdAt: '2026-01-05T09:00:00Z',
  },
  {
    id: 'u2',
    name: 'Marco Bianchi',
    email: 'marco.bianchi@nordvik.example',
    role: 'EDITOR',
    isActive: true,
    lastLoginAt: '2026-03-02T12:00:00Z',
    createdAt: '2026-01-05T09:00:00Z',
  },
  {
    id: 'u3',
    name: 'Jonas Holm',
    email: 'jonas.holm@nordvik.example',
    role: 'EDITOR',
    isActive: false,
    lastLoginAt: null,
    createdAt: '2026-01-05T09:00:00Z',
  },
];

beforeEach(() => {
  // The page asks for the people and for who is signed in.
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) =>
      new URL(request.url).pathname === '/api/auth/me'
        ? jsonResponse(200, ME)
        : jsonResponse(200, { data: USERS }),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  navigation.params = new URLSearchParams();
  navigation.replace.mockClear();
});

describe('UsersView', () => {
  it('masks the temporary password and toggles visibility without submitting', async () => {
    const { user } = renderWithProviders(<UsersView />);
    await user.click(
      await screen.findByRole('button', { name: 'Create user' }),
    );
    const dialog = within(await screen.findByRole('dialog'));
    const field = dialog.getByLabelText('Temporary Password');
    expect(field).toHaveAttribute('type', 'password');
    await user.type(field, 'test-value');
    await user.click(dialog.getByRole('button', { name: 'Show password' }));
    expect(field).toHaveAttribute('type', 'text');
    await user.click(dialog.getByRole('button', { name: 'Hide password' }));
    expect(field).toHaveAttribute('type', 'password');
    expect(field).toHaveValue('test-value');
  });

  it('reads in English by default', async () => {
    renderWithProviders(<UsersView />);

    expect(
      await screen.findByText(
        '3 people · 1 administrator · 2 editors · visible to administrators only',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: 'Last sign-in' }),
    ).toBeInTheDocument();
    expect(screen.getByText('2 Mar 2026')).toBeInTheDocument();
    expect(screen.getByText('Administrator')).toBeInTheDocument();
  });

  it('reads in Italian: headings, roles, statuses and dates', async () => {
    const { user } = renderWithProviders(<UsersView />, { locale: 'it' });

    expect(
      await screen.findByText(
        '3 persone · 1 amministratore · 2 editor · visibile solo agli amministratori',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Utenti' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: 'Ultimo accesso' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Amministratore')).toBeInTheDocument();
    expect(screen.getByText('Disattivato')).toBeInTheDocument();
    expect(screen.getByText('(tu)')).toBeInTheDocument();
    // Marco's last sign-in, as an Italian date.
    expect(screen.getByText('2 mar 2026')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Riattiva Jonas Holm' }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Disattiva Marco Bianchi' }),
    );
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Disattivare Marco Bianchi?',
    });
    expect(
      within(dialog).getByRole('button', { name: 'Annulla' }),
    ).toBeInTheDocument();
  });

  it('says, in Italian, why the last administrator stays active', async () => {
    const { user } = renderWithProviders(<UsersView />, { locale: 'it' });

    await user.click(
      await screen.findByRole('button', { name: 'Disattiva Elena Rossi' }),
    );
    const dialog = await screen.findByRole('alertdialog', {
      name: 'Non puoi disattivare Elena Rossi',
    });
    expect(dialog).toHaveTextContent(
      'Non puoi disattivare l’ultimo amministratore attivo.',
    );
  });

  describe('search', () => {
    it('starts from the search in the address bar, as after a reload', async () => {
      navigation.params = new URLSearchParams('q=marco');
      renderWithProviders(<UsersView />);

      expect(
        await screen.findByRole('searchbox', { name: 'Search users' }),
      ).toHaveValue('marco');
      const asked = vi
        .mocked(fetch)
        .mock.calls.map(([request]) => new URL((request as Request).url));
      expect(
        asked.some(
          (url) =>
            url.pathname === '/api/users' &&
            url.searchParams.get('q') === 'marco',
        ),
      ).toBe(true);
    });

    it('keeps what you type in the address bar, replacing the entry', async () => {
      const { user } = renderWithProviders(<UsersView />);

      await user.type(
        await screen.findByRole('searchbox', { name: 'Search users' }),
        'jonas',
      );

      await vi.waitFor(() =>
        expect(navigation.replace).toHaveBeenCalledWith('/users?q=jonas', {
          scroll: false,
        }),
      );
    });
  });
});
