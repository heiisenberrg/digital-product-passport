/** @vitest-environment happy-dom */
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product, PublicPassport } from '@/features/products/api';
import { PASSPORT } from '@/test/fixtures';
import { jsonResponse, renderWithProviders } from '@/test/render';
import { CompareView } from './CompareView';

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'p1' }),
  useSearchParams: () => new URLSearchParams('from=2&to=3'),
}));

/** v3: a lower carbon footprint, and Elastane swapped for a PU coating. */
const V3: PublicPassport = {
  ...PASSPORT,
  materials: [
    PASSPORT.materials[0]!,
    {
      name: 'PU coating',
      percentage: 38,
      originCountry: null,
      isRecyclable: false,
    },
  ],
  sustainability: { ...PASSPORT.sustainability!, carbonFootprintKgCo2e: 13.8 },
};

const PRODUCT: Product = {
  id: 'p1',
  name: 'Test Shell Jacket',
  sku: 'TST-0001',
  serialNumber: 'TS0001-00001',
  status: 'PUBLISHED',
  category: { id: 'c1', name: 'Apparel', archived: false },
  originCountry: null,
  coverImage: null,
  passport: {
    publicId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
    url: 'https://dpp.example.com/passport/7c9e6679-7425-40de-944b-e07fc1f90ae7',
    status: 'ACTIVE',
    version: 3,
    firstPublishedAt: '2026-10-02T08:00:00.000Z',
    publishedAt: '2026-12-13T08:46:00.000Z',
  },
  views: 0,
  changesPending: false,
  updatedAt: '2026-12-13T08:46:00.000Z',
  deletedAt: null,
  description: null,
  productionDate: null,
  createdAt: '2026-10-01T08:00:00.000Z',
};

const summary = (version: number, live: boolean) => ({
  version,
  publishedAt: '2026-12-13T12:00:00.000Z',
  publishedBy: 'Elena Rossi',
  contentHash: String(version).repeat(64),
  live,
});

/** What the API answers, by path. */
const ANSWERS: Record<string, unknown> = {
  '/api/products/p1': PRODUCT,
  '/api/products/p1/versions': {
    pendingChanges: null,
    versions: [summary(3, true), summary(2, false)],
  },
};

/** v2 and v3's content: the ones above unless a test says. */
let older: PublicPassport = PASSPORT;
let newer: PublicPassport = V3;

beforeEach(() => {
  older = PASSPORT;
  newer = V3;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const path = new URL(request.url).pathname;
      if (path === '/api/products/p1/versions/2') {
        return jsonResponse(200, { ...summary(2, false), passport: older });
      }
      if (path === '/api/products/p1/versions/3') {
        return jsonResponse(200, { ...summary(3, true), passport: newer });
      }
      return jsonResponse(200, ANSWERS[path]);
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('CompareView in Italian', () => {
  it('words the changes, and formats their figures, in Italian', async () => {
    renderWithProviders(<CompareView />, { locale: 'it' });

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Confronta v2 → v3',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/v3 \(online\)/)).toBeInTheDocument();

    const materials = screen.getByRole('region', { name: 'Materiali' });
    expect(
      within(materials).getByText('PU coating aggiunto'),
    ).toBeInTheDocument();
    expect(within(materials).getByText('Elastane rimosso')).toBeInTheDocument();
    expect(
      within(materials).getByText('In entrambe le versioni il totale è 100%.'),
    ).toBeInTheDocument();

    const sustainability = screen.getByRole('region', {
      name: 'Sostenibilità',
    });
    expect(sustainability).toHaveTextContent(
      'Impronta di carbonio 14,2 kg CO₂e → 13,8 kg CO₂e',
    );
    expect(
      screen.getByRole('region', { name: 'Certificazioni' }),
    ).toHaveTextContent('Nessuna modifica');
    expect(
      screen.getByRole('button', { name: 'Cronologia versioni' }),
    ).toBeInTheDocument();
  });
});

describe('CompareView', () => {
  it('shows a gallery description and a name changed only in case', async () => {
    const gallery = [{ url: '/passport/p/files/g1', altText: 'Front' }];
    older = { ...PASSPORT, gallery };
    newer = {
      ...PASSPORT,
      gallery: [{ ...gallery[0]!, altText: 'Front, hood up' }],
      materials: [
        { ...PASSPORT.materials[0]!, name: 'Recycled Polyamide' },
        PASSPORT.materials[1]!,
      ],
    };
    renderWithProviders(<CompareView />);

    expect(
      await screen.findByRole('region', { name: 'Images' }),
    ).toHaveTextContent('Gallery image 1 description Front → Front, hood up');
    expect(screen.getByRole('region', { name: 'Materials' })).toHaveTextContent(
      'Recycled Polyamide · Name Recycled polyamide → Recycled Polyamide',
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
