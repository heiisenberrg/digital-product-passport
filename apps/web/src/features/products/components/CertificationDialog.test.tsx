/** @vitest-environment happy-dom */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '@/test/render';
import type { Certification } from '../api';
import { CertificationDialog } from './CertificationDialog';

function certification(issueDate: string, expiryDate: string): Certification {
  return {
    id: 'c1',
    name: 'GRS',
    issuingAuthority: 'Textile Exchange',
    issueDate,
    expiryDate,
    status: 'valid',
    file: {
      id: 'f1',
      name: 'grs.pdf',
      contentType: 'application/pdf',
      sizeBytes: 1677721,
      url: '/files/f1',
    },
  };
}

describe('CertificationDialog', () => {
  it('lets a certificate expire on its issue day', () => {
    renderWithProviders(
      <CertificationDialog
        open
        onClose={() => {}}
        productId="p1"
        certification={certification('2026-06-10', '2026-06-10')}
      />,
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Save certification' }),
    ).toBeEnabled();
  });

  it('refuses an expiry before the issue date, in English and Italian', () => {
    const early = certification('2026-06-10', '2026-06-09');
    const { unmount } = renderWithProviders(
      <CertificationDialog
        open
        onClose={() => {}}
        productId="p1"
        certification={early}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'The expiry date must be on or after the issue date.',
    );
    expect(
      screen.getByRole('button', { name: 'Save certification' }),
    ).toBeDisabled();
    unmount();

    renderWithProviders(
      <CertificationDialog
        open
        onClose={() => {}}
        productId="p1"
        certification={early}
      />,
      { locale: 'it' },
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'La data di scadenza non può essere precedente alla data di rilascio.',
    );
  });
});
