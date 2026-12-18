/** @vitest-environment happy-dom */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '@/test/render';
import type { Product } from '../api';
import { PassportStatusCard } from './PassportStatusCard';

/** A product published three times, first on 9 December 2026. */
const PRODUCT: Product = {
  id: 'p1',
  name: 'Hemsedal Ski Gloves',
  sku: 'NVK-GLV-1001',
  serialNumber: 'NV1001-00001',
  status: 'PUBLISHED',
  category: { id: 'c1', name: 'Apparel', archived: false },
  originCountry: null,
  coverImage: null,
  passport: {
    publicId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
    url: 'https://dpp.example.com/passport/7c9e6679-7425-40de-944b-e07fc1f90ae7',
    status: 'ACTIVE',
    version: 3,
    firstPublishedAt: '2026-12-09T12:00:00.000Z',
    publishedAt: '2026-12-13T08:46:00.000Z',
    withdrawnAt: null,
  },
  views: 1234,
  changesPending: false,
  updatedAt: '2026-12-13T08:46:00.000Z',
  deletedAt: null,
  description: null,
  productionDate: null,
  createdAt: '2026-10-01T08:00:00.000Z',
};

describe('PassportStatusCard', () => {
  it('shows a published passport in Italian, its date and views the Italian way', () => {
    renderWithProviders(<PassportStatusCard product={PRODUCT} />, {
      locale: 'it',
    });

    expect(
      screen.getByRole('heading', { name: 'Passaporto del prodotto' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Attivo')).toBeInTheDocument();
    expect(screen.getByText('Versione')).toBeInTheDocument();
    expect(screen.getByText('Prima pubblicazione')).toBeInTheDocument();
    expect(screen.getByText('9 dic 2026')).toBeInTheDocument();
    expect(screen.getByText('1.234')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Mostra il codice QR' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Scarica QR' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', {
        name: 'Codice QR che porta al passaporto del prodotto',
      }),
    ).toBeInTheDocument();
  });

  it('says in Italian what a withdrawn passport keeps', () => {
    renderWithProviders(
      <PassportStatusCard
        product={{
          ...PRODUCT,
          status: 'DRAFT',
          passport: { ...PRODUCT.passport!, status: 'WITHDRAWN' },
        }}
      />,
      { locale: 'it' },
    );

    expect(screen.getByText('Ritirato')).toBeInTheDocument();
    expect(screen.getByText('Ultima versione')).toBeInTheDocument();
    expect(screen.getByText('ID passaporto · mantenuto')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Una nuova pubblicazione riattiva il passaporto come v4.',
      ),
    ).toBeInTheDocument();
  });

  it('says when a withdrawn passport was unpublished, in English and Italian', () => {
    const product: Product = {
      ...PRODUCT,
      status: 'DRAFT',
      passport: {
        ...PRODUCT.passport!,
        status: 'WITHDRAWN',
        withdrawnAt: '2026-12-12T09:58:00.000Z',
      },
    };
    const { unmount } = renderWithProviders(
      <PassportStatusCard product={product} />,
    );
    expect(screen.getByText('Unpublished')).toBeInTheDocument();
    expect(screen.getByText('12 Dec 2026')).toBeInTheDocument();
    unmount();

    renderWithProviders(<PassportStatusCard product={product} />, {
      locale: 'it',
    });
    expect(screen.getByText('Ritiro')).toBeInTheDocument();
    expect(screen.getByText('12 dic 2026')).toBeInTheDocument();
  });

  it('keeps the English wording and formats', () => {
    renderWithProviders(<PassportStatusCard product={PRODUCT} />);

    expect(
      screen.getByRole('heading', { name: 'Product passport' }),
    ).toBeInTheDocument();
    expect(screen.getByText('First published')).toBeInTheDocument();
    expect(screen.getByText('9 Dec 2026')).toBeInTheDocument();
    expect(screen.getByText('1,234')).toBeInTheDocument();
  });
});
