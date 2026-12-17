/** @vitest-environment happy-dom */
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSetLocale } from '@/i18n/I18nProvider';
import { jsonResponse, renderWithProviders } from '@/test/render';
import { ProductGeneralForm } from './ProductGeneralForm';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));

/** The API's answers by path; each call gets a fresh response. */
const ANSWERS: Record<string, unknown> = {
  '/api/auth/me': {
    id: 'u1',
    name: 'Marco Bianchi',
    email: 'marco@example.test',
    role: 'EDITOR',
    isActive: true,
    lastLoginAt: null,
    createdAt: '2026-01-05T09:00:00Z',
  },
  '/api/categories': { data: [] },
  // Sorted by English name, as the API sends them.
  '/api/countries': {
    data: [
      { code: 'DE', name: 'Germany' },
      { code: 'PT', name: 'Portugal' },
      { code: 'GB', name: 'United Kingdom' },
    ],
  },
};

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn((request: Request) =>
      Promise.resolve(
        jsonResponse(200, ANSWERS[new URL(request.url).pathname] ?? {}),
      ),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ProductGeneralForm in Italian', () => {
  it('labels the form, counts in Italian and names countries in Italian order', async () => {
    renderWithProviders(<ProductGeneralForm />, { locale: 'it' });

    expect(
      screen.getByRole('heading', { name: 'Identificazione' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Nome del prodotto/)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Crea prodotto' }),
    ).toBeInTheDocument();
    expect(screen.getByText('0 / 2.000')).toBeInTheDocument();

    const country = screen.getByLabelText(/Paese di origine/);
    await within(country).findByRole('option', { name: 'Portogallo' });
    expect(
      within(country)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Scegli un paese', 'Germania', 'Portogallo', 'Regno Unito']);
  });

  it('keeps what was typed when the language switches', async () => {
    function SwitchToItalian() {
      const setLocale = useSetLocale();
      return (
        <button type="button" onClick={() => setLocale('it')}>
          IT
        </button>
      );
    }
    const { user } = renderWithProviders(
      <>
        <SwitchToItalian />
        <ProductGeneralForm />
      </>,
    );

    expect(screen.getByPlaceholderText('e.g. NVK-JKT-2041')).toBeRequired();
    expect(screen.getByPlaceholderText('e.g. NV2041-00087')).toBeRequired();
    await user.type(screen.getByLabelText(/Product name/), 'Giacca');
    await user.type(screen.getByLabelText(/Description/), 'Calda');
    expect(screen.getByText('5 / 2,000')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'IT' }));

    expect(screen.getByLabelText(/Nome del prodotto/)).toHaveValue('Giacca');
    expect(screen.getByLabelText(/Descrizione/)).toHaveValue('Calda');
    expect(screen.getByText('5 / 2.000')).toBeInTheDocument();
  });

  it('says in Italian what is missing to save', async () => {
    const { user } = renderWithProviders(<ProductGeneralForm />, {
      locale: 'it',
    });

    await user.click(screen.getByRole('button', { name: 'Crea prodotto' }));

    expect(
      await screen.findByText('Inserisci il nome del prodotto.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Inserisci lo SKU.')).toBeInTheDocument();
    expect(screen.getByText('Scegli una categoria.')).toBeInTheDocument();
  });
});
