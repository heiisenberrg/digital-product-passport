/** @vitest-environment happy-dom */
import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/i18n/locale';
import { jsonResponse, renderWithProviders } from '@/test/render';
import { RestoreProductDialog } from './RestoreProductDialog';

const PRODUCT = {
  id: '0b6f1c64-3c1e-4f4a-9a43-6f0d2f6f1a2b',
  name: 'Test Shell Jacket',
  status: 'PUBLISHED' as const,
  passport: {
    publicId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
    url: 'https://dpp.example.test/passport/7c9e6679-7425-40de-944b-e07fc1f90ae7',
    status: 'WITHDRAWN' as const,
    version: 3,
    firstPublishedAt: '2026-09-14T09:00:00Z',
    publishedAt: '2026-09-14T09:00:00Z',
    withdrawnAt: '2026-12-12T12:00:00Z',
  },
};

// The API's sentence, which stays English in both languages.
const REASON = 'Another product now uses SKU TST-JKT-001.';

beforeEach(() => {
  // The API refuses: a live product took the SKU meanwhile.
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      jsonResponse(409, {
        type: 'urn:dpp:error:duplicate',
        title: 'This already exists.',
        status: 409,
        detail: REASON,
      }),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function refuse(locale: Locale, confirm: string) {
  const { user } = renderWithProviders(
    <RestoreProductDialog open onClose={() => {}} product={PRODUCT} />,
    { locale },
  );
  await user.click(screen.getByRole('button', { name: confirm }));
  return screen.findByRole('alert');
}

describe('RestoreProductDialog', () => {
  it('asks in Italian, saying what comes back', () => {
    renderWithProviders(
      <RestoreProductDialog open onClose={() => {}} product={PRODUCT} />,
      { locale: 'it' },
    );
    expect(
      screen.getByRole('heading', { name: 'Ripristinare Test Shell Jacket?' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Torna nel tuo elenco prodotti così com’era. Il suo passaporto si riattiva con lo stesso ID, lo stesso codice QR e la versione 3.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Annulla' })).toBeInTheDocument();
  });

  it('shows a refusal in Italian as a heading over the API’s sentence', async () => {
    const alert = await refuse('it', 'Ripristina prodotto');

    expect(alert).toHaveTextContent(`Impossibile ripristinare${REASON}`);
    expect(screen.getByRole('button', { name: 'OK' })).toBeInTheDocument();
    // Read out as English: the Italian heading isn't, the API's sentence is.
    expect(screen.getByText(REASON)).toHaveAttribute('lang', 'en');
    expect(screen.getByText('Impossibile ripristinare')).not.toHaveAttribute(
      'lang',
    );
  });

  it('keeps the English refusal as one sentence', async () => {
    const alert = await refuse('en', 'Restore product');

    expect(alert).toHaveTextContent(
      'Can’t restore: another product now uses SKU TST-JKT-001.',
    );
  });
});
