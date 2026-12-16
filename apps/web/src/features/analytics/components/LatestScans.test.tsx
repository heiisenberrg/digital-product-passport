/** @vitest-environment happy-dom */
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '@/test/render';
import type { LatestScan } from '../api';
import { LatestScans } from './LatestScans';

const SCANS: LatestScan[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    occurredAt: '2026-12-13T09:41:00.000Z',
    source: 'DIRECT',
    product: {
      id: '00000000-0000-4000-8000-000000000002',
      name: 'Arctic Trail Shell Jacket',
    },
    country: { code: 'PT', name: 'Portugal' },
    browser: 'Mobile Safari',
    browserVersion: '18',
    os: 'iOS',
    osVersion: '18.2',
    language: 'it-IT',
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    occurredAt: '2026-12-13T08:05:00.000Z',
    source: 'QR',
    product: {
      id: '00000000-0000-4000-8000-000000000002',
      name: 'Arctic Trail Shell Jacket',
    },
    country: null,
    browser: null,
    browserVersion: null,
    os: null,
    osVersion: null,
    language: null,
  },
];

describe('LatestScans', () => {
  it('reads in Italian: headers, countries, sources and times', () => {
    renderWithProviders(<LatestScans scans={SCANS} timeZone="Europe/Rome" />, {
      locale: 'it',
    });

    for (const header of ['Data e ora', 'Prodotto', 'Fonte', 'Paese']) {
      expect(
        screen.getByRole('columnheader', { name: header }),
      ).toBeInTheDocument();
    }
    // The API names the country in English; Italian names it itself.
    expect(screen.getByText('Portogallo')).toBeInTheDocument();
    expect(screen.getByText('Diretto')).toBeInTheDocument();
    // Browser and system names are data, as the API sent them.
    expect(screen.getByText('Mobile Safari 18')).toBeInTheDocument();
    expect(screen.getByText('13 dic, 10:41')).toBeInTheDocument();
    expect(screen.getByText('Le ultime 2 scansioni')).toBeInTheDocument();
    expect(screen.getByText('Fuso orario: Europe/Rome')).toBeInTheDocument();
    // An unknown country, OS, browser and language each say so.
    expect(screen.getAllByText('Sconosciuto')).toHaveLength(4);
  });

  it('leaves out the product column for one product’s scans', () => {
    renderWithProviders(
      <LatestScans
        scans={SCANS}
        timeZone="Europe/Rome"
        product="Arctic Trail Shell Jacket"
      />,
    );

    expect(
      screen.getByRole('heading', {
        name: 'Latest scans · Arctic Trail Shell Jacket',
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('columnheader', { name: 'Product' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Portugal')).toBeInTheDocument();
    expect(screen.getByText('Latest 2 scans')).toBeInTheDocument();
  });
});
