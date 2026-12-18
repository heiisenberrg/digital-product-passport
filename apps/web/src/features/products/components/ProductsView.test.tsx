/** @vitest-environment happy-dom */
import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/i18n/locale';
import { jsonResponse, renderWithProviders } from '@/test/render';
import type { ProductList, ProductSummary } from '../api';
import { ProductsView } from './ProductsView';

// One URL for the whole test: the list reads its state from it.
const navigation = vi.hoisted(() => ({
  params: new URLSearchParams(),
  push: vi.fn(),
  replace: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: navigation.push, replace: navigation.replace }),
  usePathname: () => '/products',
  useSearchParams: () => navigation.params,
}));

const PUBLISHED: ProductSummary = {
  id: '0b6f1c64-3c1e-4f4a-9a43-6f0d2f6f1a2b',
  name: 'Test Shell Jacket',
  sku: 'TST-JKT-001',
  serialNumber: 'TS001-00001',
  status: 'PUBLISHED',
  category: { id: 'c1', name: 'Apparel', archived: false },
  originCountry: { code: 'PT', name: 'Portugal' },
  coverImage: null,
  passport: {
    publicId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
    url: 'https://dpp.example.test/passport/7c9e6679-7425-40de-944b-e07fc1f90ae7',
    status: 'ACTIVE',
    version: 2,
    firstPublishedAt: '2026-09-14T09:00:00Z',
    publishedAt: '2026-09-14T09:00:00Z',
    withdrawnAt: null,
  },
  views: 1284,
  changesPending: true,
  updatedAt: '2026-09-14T09:00:00Z',
  deletedAt: null,
};

const DRAFT: ProductSummary = {
  ...PUBLISHED,
  id: '1c7f2d75-4d2f-4b5b-8b54-7f1e3f7f2b3c',
  name: 'Test Fleece',
  sku: 'TST-FLC-002',
  serialNumber: 'TS002-00001',
  status: 'DRAFT',
  category: { id: 'c2', name: 'Outerwear', archived: true },
  originCountry: null,
  passport: null,
  views: 0,
  changesPending: false,
};

const LIST: ProductList = {
  data: [PUBLISHED, DRAFT],
  meta: { page: 1, pageSize: 25, total: 2, totalPages: 1 },
  counts: { all: 2, published: 1, draft: 1, changesPending: 1, deleted: 3 },
};

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      switch (new URL(request.url).pathname) {
        case '/api/auth/me':
          return jsonResponse(200, {
            id: 'u1',
            email: 'ada@example.test',
            name: 'Ada',
            role: 'ADMIN',
            organizationId: 'o1',
          });
        case '/api/products':
          return jsonResponse(200, LIST);
        default:
          return jsonResponse(200, { data: [] });
      }
    }),
  );
});

afterEach(() => {
  navigation.params = new URLSearchParams();
  navigation.push.mockClear();
  navigation.replace.mockClear();
  vi.unstubAllGlobals();
});

function show(locale: Locale) {
  return renderWithProviders(<ProductsView />, { locale });
}

describe('ProductsView', () => {
  it('reads in Italian: counts, columns, statuses, country and numbers', async () => {
    show('it');

    expect(
      await screen.findByText(
        '2 prodotti · 1 pubblicato · 1 bozza · 1 con modifiche in attesa',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Prodotti' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Nuovo prodotto' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: 'Nome prodotto' }),
    ).toBeInTheDocument();
    // The table and the phone cards both carry the pills.
    expect(screen.getAllByText('Bozza')).toHaveLength(2);
    expect(
      screen.getAllByText('Pubblicato · modifiche in attesa'),
    ).not.toHaveLength(0);
    // Data stays as typed; the country and the number follow the language.
    expect(screen.getByText('Apparel · Portogallo')).toBeInTheDocument();
    expect(screen.getByText('Outerwear (archiviata)')).toBeInTheDocument();
    expect(screen.getByText('1.284')).toBeInTheDocument();
    expect(
      await screen.findByRole('link', { name: 'Eliminati (3)' }),
    ).toBeInTheDocument();
  });

  it('changes status without dropping the search or country, and resets the page, as a step Back undoes', async () => {
    navigation.params = new URLSearchParams('q=trail&country=PT&page=2');
    const { user } = show('en');
    const status = await screen.findByRole('combobox', { name: 'Status' });
    await user.click(status);
    await user.click(await screen.findByRole('option', { name: 'Draft' }));
    expect(navigation.push).toHaveBeenCalledWith(
      '/products?q=trail&status=DRAFT&country=PT',
      { scroll: false },
    );
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(navigation.push).toHaveBeenLastCalledWith('/products', {
      scroll: false,
    });
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it('reads in English as before', async () => {
    show('en');

    expect(
      await screen.findByText(
        '2 products · 1 published · 1 draft · 1 with changes pending',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Apparel · Portugal')).toBeInTheDocument();
    expect(screen.getByText('Outerwear (archived)')).toBeInTheDocument();
    expect(screen.getByText('1,284')).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Open passport (available after publishing)',
      }),
    ).toBeDisabled();
  });
});
