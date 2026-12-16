/** @vitest-environment happy-dom */
import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, renderWithProviders } from '@/test/render';
import { CategoriesView } from './CategoriesView';

// Archived on 9 December 2026 at midday UTC: the same day in any time zone.
const CATEGORIES = [
  {
    id: 'c1',
    name: 'Footwear',
    createdAt: '2026-01-05T09:00:00Z',
    productCount: 18,
    archivedAt: null,
  },
  {
    id: 'c2',
    name: 'Headwear',
    createdAt: '2026-01-05T09:00:00Z',
    productCount: 1,
    archivedAt: null,
  },
  {
    id: 'c3',
    name: 'Gloves',
    createdAt: '2026-01-05T09:00:00Z',
    productCount: 0,
    archivedAt: '2026-12-09T12:00:00Z',
  },
];

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => jsonResponse(200, { data: CATEGORIES })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('CategoriesView', () => {
  it('reads in English by default', async () => {
    renderWithProviders(<CategoriesView />);

    expect(
      await screen.findByText('2 categories · visible to administrators only'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('18 products')).not.toHaveLength(0);
    expect(screen.getByText('Archived (1)')).toBeInTheDocument();
    expect(screen.getByText('Archived 9 Dec 2026')).toBeInTheDocument();
  });

  it('reads in Italian; the category names stay as typed', async () => {
    const { user } = renderWithProviders(<CategoriesView />, { locale: 'it' });

    expect(
      await screen.findByText(
        '2 categorie · visibile solo agli amministratori',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Categorie' }),
    ).toBeInTheDocument();
    // Both the column and, on phones, the line under the name.
    expect(screen.getAllByText('18 prodotti')).not.toHaveLength(0);
    expect(screen.getAllByText('1 prodotto')).not.toHaveLength(0);
    expect(
      screen.getByRole('button', { name: 'Rinomina Footwear' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Archiviate (1)')).toBeInTheDocument();
    expect(screen.getByText('Archiviata il 9 dic 2026')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Archivia Footwear' }));
    expect(
      await screen.findByRole('alertdialog', { name: 'Archiviare Footwear?' }),
    ).toHaveTextContent('I prodotti che la usano la mantengono');
  });
});
