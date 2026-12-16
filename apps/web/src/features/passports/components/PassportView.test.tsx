/** @vitest-environment happy-dom */
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PASSPORT } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { PassportView, type PublicPassport } from './PassportView';

const record = PASSPORT.passport!;

function show(passport: PublicPassport, exportPdf = false) {
  return renderWithProviders(
    <PassportView passport={passport} exportPdf={exportPdf} />,
  );
}

describe('PassportView', () => {
  it('shows a published passport as verified, its sections listed at the top', () => {
    show(PASSPORT);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Test Shell Jacket' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Verified Product')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    const nav = screen.getByRole('navigation', { name: 'On this page' });
    for (const link of within(nav).getAllByRole('link')) {
      const target = link.getAttribute('href')?.slice(1) ?? '';
      // Each link leads to a section that is on the page.
      expect(document.getElementById(target)).not.toBeNull();
    }
  });

  it('warns, and drops the badge, when the passport doesn’t match its record', () => {
    show({
      ...PASSPORT,
      passport: {
        ...record,
        verification: { verified: false, contentHash: 'b'.repeat(64) },
      },
    });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'This page doesn’t match the published record. Don’t rely on it; contact Test Outdoor.',
    );
    expect(screen.queryByText('Verified Product')).not.toBeInTheDocument();
  });

  it('marks a preview as such, never as verified', () => {
    show({ ...PASSPORT, preview: true, passport: null }, true);

    expect(screen.getByText('Preview')).toBeInTheDocument();
    expect(screen.queryByText('Verified Product')).not.toBeInTheDocument();
    // A preview isn't published: there is no PDF of it.
    expect(
      screen.queryByRole('button', { name: 'PDF' }),
    ).not.toBeInTheDocument();
  });

  it('offers the PDF on the public page only', () => {
    show(PASSPORT, true);
    expect(screen.getByRole('button', { name: 'PDF' })).toBeInTheDocument();
  });

  it('says when a certification has expired', () => {
    show({
      ...PASSPORT,
      certifications: [
        {
          ...PASSPORT.certifications[0]!,
          expiryDate: '2026-11-30',
          status: 'expired',
        },
      ],
    });

    expect(screen.getByText('Expired')).toBeInTheDocument();
    expect(screen.getByText('Expired on')).toBeInTheDocument();
    expect(screen.queryByText('Valid')).not.toBeInTheDocument();
  });

  it('says when there are no sustainability figures', () => {
    show({ ...PASSPORT, sustainability: null });
    expect(screen.getByText('No sustainability data yet')).toBeInTheDocument();
  });
});
