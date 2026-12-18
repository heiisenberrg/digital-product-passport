/** @vitest-environment happy-dom */
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatsFor } from '@/i18n/format';
import type { Locale } from '@/i18n/locale';
import { jsonResponse, renderWithProviders } from '@/test/render';
import type { AuditLog } from '@/features/audit/api';
import type { Dashboard } from '../api';
import { DashboardView } from './DashboardView';

const JACKET = {
  id: '9c1d36d2-53de-493e-9624-6c1ebc8b1243',
  name: 'Arctic Trail Shell Jacket',
};

const DASHBOARD: Dashboard = {
  timeZone: 'Europe/Rome',
  products: { total: 12, addedThisMonth: 3 },
  passports: { live: 8, created: 9, withdrawn: 1 },
  // 221 against 200 is +10.5%.
  views: { total: 1284, thisWeek: 221, previousWeek: 200, today: 14 },
  week: [9, 10, 11, 12, 13, 14, 15].map((date) => ({
    date: `2026-12-${date}`,
    qr: 20,
    direct: 10,
  })),
  topProducts: [{ ...JACKET, views: 412 }],
  attention: {
    expiredCertifications: [
      {
        id: '00000000-0000-4000-8000-000000000010',
        name: 'OEKO-TEX Standard 100',
        expiryDate: '2026-12-14',
        product: JACKET,
      },
    ],
    draftsMissingSustainability: [],
  },
};

const LOG: AuditLog = {
  data: [
    {
      id: '00000000-0000-4000-8000-000000000001',
      at: '2026-12-13T09:39:00.000Z',
      actor: {
        id: '00000000-0000-4000-8000-000000000002',
        name: 'Elena Rossi',
      },
      action: 'PASSPORT_PUBLISHED',
      entity: { type: 'product', ...JACKET, deleted: false },
      details: { version: 1 },
      changes: [],
      requestId: 'req_8f3a21c4',
      ipAddress: null,
    },
  ],
  meta: { page: 1, pageSize: 5, total: 1, totalPages: 1 },
  timeZone: 'Europe/Rome',
};

/** What /api/dashboard answers: the dashboard above unless a test says. */
let answer: Dashboard = DASHBOARD;

beforeEach(() => {
  answer = DASHBOARD;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const path = new URL(request.url).pathname;
      if (path === '/api/auth/me') {
        return jsonResponse(200, {
          id: '00000000-0000-4000-8000-000000000002',
          email: 'elena@example.test',
          name: 'Elena Rossi',
          role: 'ADMIN',
          organization: {
            id: '00000000-0000-4000-8000-000000000003',
            name: 'Nordvik Outdoor',
          },
        });
      }
      if (path === '/api/dashboard') return jsonResponse(200, answer);
      if (path === '/api/audit-logs') return jsonResponse(200, LOG);
      return jsonResponse(404, { title: 'Not found', status: 404 });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function show(locale: Locale) {
  return renderWithProviders(<DashboardView />, { locale });
}

/** The innermost element reading `text`, a link inside it or not. */
function sentence(text: string) {
  return (_: string, element: Element | null) =>
    element?.textContent === text &&
    ![...element.children].some((child) => child.textContent === text);
}

describe('DashboardView', () => {
  it('reads in Italian, with Italian dates and numbers', async () => {
    show('it');

    expect(await screen.findByText('Prodotti totali')).toBeInTheDocument();
    expect(screen.getByText('Passaporti pubblicati')).toBeInTheDocument();
    expect(screen.getByText('Codici QR generati')).toBeInTheDocument();
    expect(screen.getByText('Prodotti più visti')).toBeInTheDocument();
    expect(screen.getByText('Scansioni · ultimi 7 giorni')).toBeInTheDocument();
    // Numbers grouped and with a decimal comma, the Italian way.
    expect(screen.getByText('1.284')).toBeInTheDocument();
    expect(screen.getByText('+10,5%')).toBeInTheDocument();
    // Today's date, which the header writes: "martedì 15 dicembre 2026".
    const today = formatsFor('it').longDate(new Date());
    expect(screen.getByText(`Nordvik Outdoor · ${today}`)).toBeInTheDocument();
    expect(screen.getByText('Certificato scaduto')).toBeInTheDocument();
    expect(
      screen.getByText(
        sentence(
          'OEKO-TEX Standard 100 di Arctic Trail Shell Jacket è scaduto il 14 dic 2026.',
        ),
      ),
    ).toBeInTheDocument();
  });

  it('tells the recent activity in Italian, names as they are', async () => {
    show('it');

    expect(await screen.findByText('Attività recenti')).toBeInTheDocument();
    expect(
      await screen.findByText(
        sentence(
          'Elena Rossi ha pubblicato Arctic Trail Shell Jacket · versione 1',
        ),
      ),
    ).toBeInTheDocument();
    // In the organization's time zone: 09:39 UTC is 10:39 in Rome.
    expect(screen.getByText('13 dic 2026, 10:39')).toBeInTheDocument();
  });

  it('asks the audit log for changes only: sign-ins stay out of Recent activity', async () => {
    show('en');

    expect(
      await screen.findByText(
        sentence('Elena Rossi published Arctic Trail Shell Jacket · version 1'),
      ),
    ).toBeInTheDocument();
    const log = vi
      .mocked(fetch)
      .mock.calls.map(([request]) => new URL((request as Request).url))
      .find((url) => url.pathname === '/api/audit-logs');
    expect(log?.searchParams.get('changesOnly')).toBe('true');
  });

  it('stays as it was in English', async () => {
    show('en');

    expect(await screen.findByText('Total products')).toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.getByText('1,284')).toBeInTheDocument();
    expect(screen.getByText('+10.5%')).toBeInTheDocument();
    expect(screen.getByText('Scans · last 7 days')).toBeInTheDocument();
    const today = formatsFor('en').longDate(new Date());
    expect(screen.getByText(`Nordvik Outdoor · ${today}`)).toBeInTheDocument();
    expect(
      await screen.findByText(
        sentence('Elena Rossi published Arctic Trail Shell Jacket · version 1'),
      ),
    ).toBeInTheDocument();
  });

  it('offers the first product to an organization that never had one', async () => {
    answer = {
      ...DASHBOARD,
      products: { total: 0, addedThisMonth: 0 },
      passports: { live: 0, created: 0, withdrawn: 0 },
      views: { total: 0, thisWeek: 0, previousWeek: 0, today: 0 },
      topProducts: [],
    };
    show('en');

    expect(await screen.findByText('Created on publish')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Create your first product' }),
    ).toBeInTheDocument();
  });

  it('keeps the real figures once every product is deleted', async () => {
    // Two passports were published, then their products deleted.
    answer = {
      ...DASHBOARD,
      products: { total: 0, addedThisMonth: 0 },
      passports: { live: 0, created: 2, withdrawn: 2 },
      views: { total: 37, thisWeek: 0, previousWeek: 5, today: 0 },
      topProducts: [],
    };
    show('en');

    const figures = await screen.findByRole('region', {
      name: 'Key figures',
    });
    expect(within(figures).getByText('2 withdrawn')).toBeInTheDocument();
    expect(within(figures).getByText('37')).toBeInTheDocument();
    expect(within(figures).queryByText('No scans yet')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Create your first product' }),
    ).not.toBeInTheDocument();
  });
});
