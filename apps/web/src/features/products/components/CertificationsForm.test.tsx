/** @vitest-environment happy-dom */
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, renderWithProviders } from '@/test/render';
import type { Certification, Product } from '../api';
import { CertificationsSection } from './CertificationsForm';

const PRODUCT = {
  id: 'p1',
  name: 'Arctic Trail Shell Jacket',
  status: 'DRAFT',
} as Product;

function certification(
  name: string,
  extra: Partial<Certification> = {},
): Certification {
  return {
    id: name,
    name,
    issuingAuthority: 'Textile Exchange',
    issueDate: '2026-06-10',
    expiryDate: null,
    status: 'valid',
    file: {
      id: `${name}-file`,
      name: `${name}.pdf`,
      contentType: 'application/pdf',
      sizeBytes: 1677721,
      url: `/files/${name}`,
    },
    ...extra,
  };
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      jsonResponse(200, {
        data: [
          certification('GRS'),
          certification('OEKO-TEX', {
            expiryDate: '2026-03-02',
            status: 'expired',
          }),
        ],
      }),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('CertificationsSection in Italian', () => {
  it('shows each certification with Italian words, dates and sizes', async () => {
    renderWithProviders(<CertificationsSection product={PRODUCT} />, {
      locale: 'it',
    });

    const grs = await screen.findByRole('article', { name: 'GRS' });
    expect(
      screen.getByRole('button', { name: 'Aggiungi certificazione' }),
    ).toBeInTheDocument();
    expect(within(grs).getByText('Ente certificatore')).toBeInTheDocument();
    expect(within(grs).getByText('Valida')).toBeInTheDocument();
    expect(within(grs).getByText('Non scade')).toBeInTheDocument();
    expect(within(grs).getByText('10 giu 2026')).toBeInTheDocument();
    expect(within(grs).getByText('PDF · 1,6 MB')).toBeInTheDocument();
    expect(
      within(grs).getByRole('button', { name: 'Modifica GRS' }),
    ).toBeInTheDocument();

    const expired = screen.getByRole('article', { name: 'OEKO-TEX' });
    expect(within(expired).getByText('Scaduta')).toBeInTheDocument();
    expect(within(expired).getByText('2 mar 2026')).toBeInTheDocument();
  });

  it('says there are none yet, in Italian', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(200, { data: [] })),
    );
    renderWithProviders(<CertificationsSection product={PRODUCT} />, {
      locale: 'it',
    });

    expect(
      await screen.findByText('Ancora nessuna certificazione'),
    ).toBeInTheDocument();
  });
});
