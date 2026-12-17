/** @vitest-environment happy-dom */
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, renderWithProviders } from '@/test/render';
import type { Product } from '../api';
import { MaterialsSection } from './MaterialsForm';

const PRODUCT = { id: 'p1', status: 'DRAFT' } as Product;

/** The API's answers by path; each call gets a fresh response. */
const ANSWERS: Record<string, unknown> = {
  '/api/products/p1/materials': {
    data: [
      {
        id: 'm1',
        name: 'Recycled polyamide',
        percentage: 60,
        originCountry: { code: 'PT', name: 'Portugal' },
        isRecyclable: true,
      },
      {
        id: 'm2',
        name: 'Elastane',
        percentage: 39.5,
        originCountry: null,
        isRecyclable: false,
      },
    ],
  },
  '/api/countries': { data: [{ code: 'PT', name: 'Portugal' }] },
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

describe('MaterialsSection in Italian', () => {
  it('shows the total with a decimal comma, and the rows in Italian', async () => {
    renderWithProviders(<MaterialsSection product={PRODUCT} />, {
      locale: 'it',
    });

    expect(
      await screen.findByText('99,5% · aggiungi 0,5% per pubblicare'),
    ).toBeInTheDocument();
    expect(screen.getByText('Facoltativo')).toBeInTheDocument();
    expect(
      screen.getByRole('meter', { name: 'Totale dei materiali' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: 'Nome del materiale' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('checkbox', {
        name: 'Recycled polyamide è riciclabile',
      }),
    ).toBeChecked();
    expect(
      screen.getByRole('button', { name: 'Sposta Elastane in alto' }),
    ).toBeInTheDocument();

    const country = screen.getByLabelText(
      'Paese di origine di Recycled polyamide',
    );
    await within(country).findByRole('option', { name: 'Portogallo' });
    expect(country).toHaveValue('PT');
  });
});
