/** @vitest-environment happy-dom */
import { isInaccessible, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, renderWithProviders } from '@/test/render';
import type { PassportBrief, Product } from '../api';
import { PublishDialog } from './PublishDialog';

const PASSPORT: PassportBrief = {
  publicId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  url: 'https://dpp.example.com/passport/7c9e6679-7425-40de-944b-e07fc1f90ae7',
  status: 'ACTIVE',
  version: 3,
  firstPublishedAt: '2026-12-09T12:00:00.000Z',
  publishedAt: '2026-12-13T08:46:00.000Z',
  withdrawnAt: null,
};

/** Published as version 3, with saved changes waiting. */
const PRODUCT: Product = {
  id: 'p1',
  name: 'Hemsedal Ski Gloves',
  sku: 'NVK-GLV-1001',
  serialNumber: 'NV1001-00001',
  status: 'PUBLISHED',
  category: { id: 'c1', name: 'Apparel', archived: false },
  originCountry: null,
  coverImage: null,
  passport: PASSPORT,
  views: 0,
  changesPending: true,
  updatedAt: '2026-12-14T09:00:00.000Z',
  deletedAt: null,
  description: null,
  productionDate: null,
  createdAt: '2026-10-01T08:00:00.000Z',
};

let fetch: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function show(step: 'confirm' | 'blocked') {
  return renderWithProviders(
    <PublishDialog
      open
      onClose={vi.fn()}
      product={PRODUCT}
      readiness={undefined}
      step={step}
      onShowQr={vi.fn()}
    />,
    { locale: 'it' },
  );
}

describe('PublishDialog in Italian', () => {
  it('asks to publish the next version, then says it is live', async () => {
    fetch.mockResolvedValue(
      jsonResponse(200, {
        ...PASSPORT,
        version: 4,
        publishedAt: '2026-12-15T10:00:00.000Z',
      }),
    );
    const { user } = show('confirm');

    expect(
      screen.getByRole('dialog', { name: 'Vuoi pubblicare la versione 4?' }),
    ).toHaveTextContent(
      'Il passaporto pubblico si aggiorna con le modifiche salvate.',
    );
    expect(screen.getByRole('button', { name: 'Annulla' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Pubblica v4' }));

    expect(
      await screen.findByRole('dialog', { name: 'La versione 4 è online' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Scarica QR' })).toBeEnabled();
    expect(
      screen.getByRole('link', { name: 'Apri passaporto' }),
    ).toHaveAttribute('href', PASSPORT.url);
    expect(screen.getByText('ID passaporto')).toBeInTheDocument();
    // The seal is decoration: the title has just said the same.
    expect(isInaccessible(screen.getByText('Pubblicato'))).toBe(true);
  });

  it('checks what is needed while the readiness loads', () => {
    show('blocked');

    expect(
      screen.getByRole('dialog', {
        name: 'Verifica di cosa serve per pubblicare',
      }),
    ).toHaveTextContent('Completa questi punti prima di pubblicare:');
    // Two ways out, both open while it loads: the corner X and the footer button.
    const closes = screen.getAllByRole('button', { name: 'Chiudi' });
    expect(closes).toHaveLength(2);
    for (const close of closes) expect(close).toBeEnabled();
  });
});
