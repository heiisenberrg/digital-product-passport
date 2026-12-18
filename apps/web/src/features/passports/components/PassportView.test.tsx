/** @vitest-environment happy-dom */
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { cssOf } from '@/test/css';
import { PASSPORT } from '@/test/fixtures';
import { renderWithProviders } from '@/test/render';
import { PassportView, type PublicPassport } from './PassportView';

const record = PASSPORT.passport!;

function show(passport: PublicPassport, exportPdf = false) {
  return renderWithProviders(
    <PassportView passport={passport} exportPdf={exportPdf} locale="en" />,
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

describe('PassportView’s motion', () => {
  /** The verified badge's ring and the tick inside it. */
  function badge() {
    const ring = screen.getByText('Verified Product').firstElementChild!;
    return { ring, tick: ring.querySelector('svg')! };
  }

  it('plays on the public page', () => {
    const { container } = show(PASSPORT);

    expect(container.querySelectorAll('[data-reveal]').length).toBeGreaterThan(
      0,
    );
    expect(container.querySelectorAll('[data-count]').length).toBeGreaterThan(
      0,
    );
    expect(cssOf(badge().tick).join('\n')).toContain('dpp-draw');
    expect(cssOf(badge().ring).join('\n')).toContain('dpp-pulse');
  });

  it('stays still in the app, where the passport is looked at again and again', () => {
    const { container } = renderWithProviders(
      <PassportView passport={PASSPORT} animate={false} locale="en" />,
    );

    // No section waits to rise in, no figure counts, the tick doesn't draw.
    expect(container.querySelector('[data-reveal]')).toBeNull();
    expect(container.querySelector('[data-count]')).toBeNull();
    expect(screen.getByText('14.2')).toBeInTheDocument();
    expect(cssOf(badge().tick).join('\n')).not.toContain('dpp-draw');
    expect(cssOf(badge().ring).join('\n')).not.toContain('dpp-pulse');
  });
});
