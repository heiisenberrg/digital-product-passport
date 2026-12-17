/** @vitest-environment happy-dom */
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/i18n/locale';
import { jsonResponse, renderWithProviders } from '@/test/render';
import type { Analytics, Breakdown } from '../api';
import { AnalyticsView } from './AnalyticsView';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => '/analytics',
  useSearchParams: () => new URLSearchParams(),
}));

/** The top 4, then `values` more with 10 scans between them. */
function breakdown(labels: string[], values: number): Breakdown {
  return {
    total: 50,
    top: labels.map((label) => ({ value: label, label, count: 10 })),
    others: { values, count: 10 },
    unknown: 0,
  };
}

const ANALYTICS: Analytics = {
  timeZone: 'Europe/Rome',
  days: 7,
  product: null,
  scansToday: 4,
  lastScanAt: '2026-12-15T09:41:00.000Z',
  scansThisWeek: 50,
  scans: 50,
  daily: [9, 10, 11, 12, 13, 14, 15].map((date) => ({
    date: `2026-12-${date}`,
    qr: 5,
    direct: 2,
  })),
  dailyAverage: 7.1,
  peak: { date: '2026-12-15', scans: 7 },
  countriesReached: 6,
  topProducts: [],
  countries: breakdown(['IT', 'DE', 'FR', 'ES'], 2),
  browsers: breakdown(['Chrome', 'Safari', 'Firefox', 'Edge'], 1),
  operatingSystems: breakdown(['iOS', 'Android', 'Windows', 'macOS'], 3),
  languages: breakdown(['it-IT', 'de-DE', 'en-GB', 'fr-FR'], 1),
  latestScans: [],
};

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const path = new URL(request.url).pathname;
      if (path === '/api/analytics') return jsonResponse(200, ANALYTICS);
      return jsonResponse(404, { title: 'Not found', status: 404 });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The last row of a breakdown, its label: what comes after the top 4. */
async function lastLabel(title: string) {
  const card = await screen.findByRole('region', { name: title });
  const row = within(card).getAllByRole('listitem').at(-1);
  return row?.querySelector('span')?.textContent;
}

function show(locale: Locale) {
  return renderWithProviders(<AnalyticsView />, { locale });
}

describe('AnalyticsView', () => {
  it('ends every breakdown with how many others', async () => {
    show('en');

    expect(await lastLabel('Countries')).toBe('2 others');
    expect(await lastLabel('Browsers')).toBe('1 other');
    expect(await lastLabel('Operating systems')).toBe('3 others');
    expect(await lastLabel('Browser languages')).toBe('1 other');
  });

  it('says how many others in Italian, in each one’s gender', async () => {
    show('it');

    expect(await lastLabel('Paesi')).toBe('2 altri');
    expect(await lastLabel('Browser')).toBe('1 altro');
    expect(await lastLabel('Sistemi operativi')).toBe('3 altri');
    // "Lingua" is feminine.
    expect(await lastLabel('Lingue del browser')).toBe('1 altra');
  });
});
