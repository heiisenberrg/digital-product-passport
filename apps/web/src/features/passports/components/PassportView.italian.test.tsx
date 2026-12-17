/** @vitest-environment happy-dom */
import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PASSPORT } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { PassportNotFound, PassportWithdrawn } from './PassportGone';
import { PassportView } from './PassportView';

// The header's language switch refreshes the part the server renders.
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

describe('the public passport in Italian', () => {
  it('words the page, its dates, numbers and countries in Italian', () => {
    renderWithProviders(<PassportView passport={PASSPORT} locale="it" />, {
      locale: 'it',
    });

    expect(screen.getByText('Prodotto verificato')).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'In questa pagina' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Informazioni sul prodotto',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Impronta di carbonio')).toBeInTheDocument();
    expect(screen.getByText('Indice di riparabilità')).toBeInTheDocument();
    expect(screen.getByText('Paese di origine')).toBeInTheDocument();
    // The brand's own words stay as it typed them.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Test Shell Jacket' }),
    ).toBeInTheDocument();
    // Dates, numbers and countries follow the language.
    expect(screen.getByText('14 settembre 2026')).toBeInTheDocument();
    expect(screen.getByText('10 giu 2026')).toBeInTheDocument();
    expect(screen.getByText('14,2')).toBeInTheDocument();
    expect(screen.getByText('8,4')).toBeInTheDocument();
    expect(screen.getByText('Portogallo')).toBeInTheDocument();
    expect(screen.getByText('Senza scadenza')).toBeInTheDocument();
  });

  it('warns in Italian when the page doesn’t match its record', () => {
    renderWithProviders(
      <PassportView
        passport={{
          ...PASSPORT,
          passport: {
            ...PASSPORT.passport!,
            verification: { verified: false, contentHash: 'b'.repeat(64) },
          },
        }}
        locale="it"
      />,
      { locale: 'it' },
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Questa pagina non corrisponde alla versione pubblicata. Non farci affidamento: contatta Test Outdoor.',
    );
  });

  it('puts the language switch left of the PDF button on the public page', () => {
    renderWithProviders(
      <PassportView passport={PASSPORT} locale="it" exportPdf languageSwitch />,
      { locale: 'it' },
    );

    const header = screen.getByRole('banner');
    const languages = within(header).getByRole('group', { name: 'Lingua' });
    const pdf = within(header).getByRole('button', { name: 'PDF' });
    expect(
      languages.compareDocumentPosition(pdf) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('says in Italian who withdrew a passport, and when', () => {
    renderWithProviders(
      <PassportWithdrawn
        passport={{
          publicId: PASSPORT.passport!.publicId,
          withdrawnOn: '2026-12-12',
          organization: PASSPORT.organization,
        }}
        locale="it"
      />,
      { locale: 'it' },
    );

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Questo passaporto non è più disponibile',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Test Outdoor ha ritirato questo prodotto il 12 dic 2026.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('ID passaporto')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Lingua' })).toBeInTheDocument();
  });

  it.each([
    ['2026-12-08', 'l’8 dic 2026'],
    ['2026-12-11', 'l’11 dic 2026'],
    ['2026-12-01', 'l’1 dic 2026'],
  ])('elides the article before the day withdrawn, %s', (day, words) => {
    renderWithProviders(
      <PassportWithdrawn
        passport={{
          publicId: PASSPORT.passport!.publicId,
          withdrawnOn: day,
          organization: PASSPORT.organization,
        }}
        locale="it"
      />,
      { locale: 'it' },
    );

    expect(
      screen.getByText(`Test Outdoor ha ritirato questo prodotto ${words}.`),
    ).toBeInTheDocument();
  });

  it('labels its dates with nouns, which need no article', () => {
    renderWithProviders(<PassportView passport={PASSPORT} locale="it" />, {
      locale: 'it',
    });

    expect(screen.getByText('Data di rilascio')).toBeInTheDocument();
    expect(screen.getByText('Data di scadenza')).toBeInTheDocument();
    expect(screen.getByText('Data di creazione')).toBeInTheDocument();
  });

  it('says in Italian when a link leads to no passport', () => {
    renderWithProviders(<PassportNotFound locale="it" />, { locale: 'it' });

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Non troviamo questo passaporto',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Passaporto digitale del prodotto'),
    ).toBeInTheDocument();
  });
});
