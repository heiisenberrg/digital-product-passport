/** @vitest-environment happy-dom */
import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, renderWithProviders } from '@/test/render';
import type { PassportList } from '../api';
import { PassportsView } from './PassportsView';

// The search, tab and page live in the address bar.
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/passports',
  useSearchParams: () => new URLSearchParams(),
}));

const LIST: PassportList = {
  data: [
    {
      publicId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
      url: 'https://dpp.example.com/passport/7c9e6679-7425-40de-944b-e07fc1f90ae7',
      status: 'ACTIVE',
      version: 3,
      firstPublishedAt: '2026-10-02T12:00:00.000Z',
      publishedAt: '2026-12-13T12:00:00.000Z',
      withdrawnAt: null,
      withdrawal: null,
      product: {
        id: 'p1',
        name: 'Test Shell Jacket',
        sku: 'TST-0001',
        deletedAt: null,
      },
      views: 1284,
    },
    {
      publicId: '3f2a9c1e-1b2c-4d5e-8f90-a1b2c3d4e5f6',
      url: 'https://dpp.example.com/passport/3f2a9c1e-1b2c-4d5e-8f90-a1b2c3d4e5f6',
      status: 'WITHDRAWN',
      version: 1,
      firstPublishedAt: '2026-09-01T12:00:00.000Z',
      publishedAt: '2026-09-01T12:00:00.000Z',
      withdrawnAt: '2026-12-12T12:00:00.000Z',
      withdrawal: { reason: 'PRODUCT_DELETED', at: '2026-12-12T12:00:00.000Z' },
      product: {
        id: 'p2',
        name: 'Test Trail Tent',
        sku: 'TST-0002',
        deletedAt: '2026-12-12T12:00:00.000Z',
      },
      views: 12,
    },
  ],
  meta: { page: 1, pageSize: 25, total: 2, totalPages: 1 },
  counts: { all: 2, active: 1, withdrawn: 1 },
};

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      if (request.url.includes('/api/auth/me')) {
        return jsonResponse(200, {
          id: 'u1',
          email: 'ada@example.test',
          name: 'Ada',
          role: 'ADMIN',
          organization: { id: 'o1', name: 'Test Outdoor' },
        });
      }
      return jsonResponse(200, LIST);
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PassportsView in Italian', () => {
  it('lists the passports in Italian, with Italian dates and numbers', async () => {
    renderWithProviders(<PassportsView />, { locale: 'it' });

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Passaporti dei prodotti',
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('2 passaporti · 1 attivo · 1 ritirato'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: 'Prima pubblicazione' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Passaporto selezionato')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Esporta PDF' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Mostra il codice QR di Test Shell Jacket',
      }),
    ).toBeInTheDocument();
    // Dates and numbers follow the language.
    expect(screen.getByText('1.284')).toBeInTheDocument();
    expect(screen.getByText('13 dic 2026')).toBeInTheDocument();
    expect(
      screen.getByText('Prodotto eliminato il 12 dic 2026'),
    ).toBeInTheDocument();
    // An administrator may restore the deleted product.
    expect(
      await screen.findByRole('button', {
        name: 'Ripristina il prodotto Test Trail Tent',
      }),
    ).toBeInTheDocument();
  });
});
