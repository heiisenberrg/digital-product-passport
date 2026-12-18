/** @vitest-environment happy-dom */
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VersionHistory } from '@/features/versions/api';
import { formatsFor } from '@/i18n/format';
import { cssOf } from '@/test/css';
import { jsonResponse, renderWithProviders } from '@/test/render';
import type { PassportList, PassportListItem } from '../api';
import { PassportsView } from './PassportsView';

// The search, tab and page live in the address bar.
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/passports',
  useSearchParams: () => new URLSearchParams(),
}));

const LIST: PassportList = {
  data: [
    {
      publicId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
      url: 'https://dpp.example.com/passport/7c9e6679-7425-40de-944b-e07fc1f90ae7',
      status: 'ACTIVE',
      version: 3,
      firstPublishedAt: '2026-10-02T12:00:00.000Z',
      publishedAt: '2026-12-13T12:00:00.000Z',
      withdrawnAt: null,
      withdrawal: null,
      product: {
        id: 'p1',
        name: 'Test Shell Jacket',
        sku: 'TST-0001',
        deletedAt: null,
      },
      views: 1284,
    },
    {
      publicId: '3f2a9c1e-1b2c-4d5e-8f90-a1b2c3d4e5f6',
      url: 'https://dpp.example.com/passport/3f2a9c1e-1b2c-4d5e-8f90-a1b2c3d4e5f6',
      status: 'WITHDRAWN',
      version: 1,
      firstPublishedAt: '2026-09-01T12:00:00.000Z',
      publishedAt: '2026-09-01T12:00:00.000Z',
      withdrawnAt: '2026-12-12T12:00:00.000Z',
      withdrawal: { reason: 'PRODUCT_DELETED', at: '2026-12-12T12:00:00.000Z' },
      product: {
        id: 'p2',
        name: 'Test Trail Tent',
        sku: 'TST-0002',
        deletedAt: '2026-12-12T12:00:00.000Z',
      },
      views: 12,
    },
  ],
  meta: { page: 1, pageSize: 25, total: 2, totalPages: 1 },
  counts: { all: 2, active: 1, withdrawn: 1 },
};

/** Unpublished: withdrawn, but its product is still there. */
const UNPUBLISHED: PassportListItem = {
  publicId: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
  url: 'https://dpp.example.com/passport/9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
  status: 'WITHDRAWN',
  version: 2,
  firstPublishedAt: '2026-10-20T12:00:00.000Z',
  publishedAt: '2026-11-20T12:00:00.000Z',
  withdrawnAt: '2026-12-10T12:00:00.000Z',
  withdrawal: { reason: 'UNPUBLISHED', at: '2026-12-10T12:00:00.000Z' },
  product: {
    id: 'p3',
    name: 'Test Wool Beanie',
    sku: 'TST-0003',
    deletedAt: null,
  },
  views: 40,
};

/** Each product's published versions, newest first, as the API lists them. */
const HISTORY: Record<string, VersionHistory> = {
  p1: {
    pendingChanges: null,
    versions: [
      {
        version: 3,
        publishedAt: '2026-12-13T12:00:00.000Z',
        publishedBy: 'Elena Rossi',
        contentHash: 'c'.repeat(64),
        live: true,
      },
      {
        version: 2,
        publishedAt: '2026-11-19T12:00:00.000Z',
        publishedBy: 'Marco Bianchi',
        contentHash: 'b'.repeat(64),
        live: false,
      },
      {
        version: 1,
        publishedAt: '2026-10-02T12:00:00.000Z',
        publishedBy: 'Elena Rossi',
        contentHash: 'a'.repeat(64),
        live: false,
      },
    ],
  },
  // Withdrawn: none of its versions is live.
  p3: {
    pendingChanges: null,
    versions: [
      {
        version: 2,
        publishedAt: '2026-11-20T12:00:00.000Z',
        publishedBy: 'Marco Bianchi',
        contentHash: 'e'.repeat(64),
        live: false,
      },
      {
        version: 1,
        publishedAt: '2026-10-20T12:00:00.000Z',
        publishedBy: 'Elena Rossi',
        contentHash: 'd'.repeat(64),
        live: false,
      },
    ],
  },
};

/** The API: the signed-in administrator, `list`, and each product's versions. */
function stubApi(list: PassportList = LIST) {
  const fetch = vi.fn(async (request: Request) => {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/auth/me') {
      return jsonResponse(200, {
        id: 'u1',
        email: 'ada@example.test',
        name: 'Ada',
        role: 'ADMIN',
        organization: { id: 'o1', name: 'Test Outdoor' },
      });
    }
    const versionsOf = /^\/api\/products\/([^/]+)\/versions$/.exec(pathname);
    if (versionsOf) {
      const history = HISTORY[versionsOf[1]!];
      return history
        ? jsonResponse(200, history)
        : jsonResponse(404, { title: 'Not found', status: 404 });
    }
    return jsonResponse(200, list);
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

beforeEach(() => {
  stubApi();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const CODE = 'QR code linking to the product passport';
const WITHDRAWN_NOTE =
  'This passport is withdrawn: its QR code and link show ‘This passport is no longer available’.';

/** The CSS that styles a QR code image, to see whether it is greyed. */
const styleOf = (code: HTMLElement) => cssOf(code).join('\n');

describe('PassportsView', () => {
  it('greys a withdrawn passport’s code in the panel, without its downloads', async () => {
    const { user } = renderWithProviders(<PassportsView />);

    // The active one, selected first: its code at full strength, to download.
    const active = await screen.findByRole('complementary', {
      name: 'Test Shell Jacket',
    });
    expect(
      within(active).getByRole('link', { name: 'Download PNG' }),
    ).toBeInTheDocument();
    expect(within(active).queryByText(WITHDRAWN_NOTE)).toBeNull();
    expect(
      styleOf(within(active).getByRole('img', { name: CODE })),
    ).not.toContain('opacity:0.35');

    await user.click(screen.getByRole('button', { name: /^Test Trail Tent/ }));

    const withdrawn = screen.getByRole('complementary', {
      name: 'Test Trail Tent',
    });
    expect(within(withdrawn).getByText(WITHDRAWN_NOTE)).toBeInTheDocument();
    expect(
      within(withdrawn).queryByRole('link', { name: 'Download PNG' }),
    ).toBeNull();
    expect(
      within(withdrawn).queryByRole('link', { name: 'Download SVG' }),
    ).toBeNull();
    expect(
      styleOf(within(withdrawn).getByRole('img', { name: CODE })),
    ).toContain('opacity:0.35');
  });

  it('greys a withdrawn passport’s code in its QR dialog, without its downloads', async () => {
    const { user } = renderWithProviders(<PassportsView />);

    await user.click(
      await screen.findByRole('button', {
        name: 'Show QR code for Test Trail Tent',
      }),
    );

    const dialog = await screen.findByRole('dialog', { name: 'QR code' });
    expect(within(dialog).getByText(WITHDRAWN_NOTE)).toBeInTheDocument();
    expect(
      within(dialog).queryByRole('link', { name: 'Download SVG' }),
    ).toBeNull();
    expect(
      within(dialog).queryByRole('link', { name: 'Download PNG' }),
    ).toBeNull();
    expect(styleOf(within(dialog).getByRole('img', { name: CODE }))).toContain(
      'opacity:0.35',
    );
  });

  it('offers no QR download on a withdrawn passport’s row, only on a live one', async () => {
    renderWithProviders(<PassportsView />);

    expect(
      await screen.findByRole('button', {
        name: 'Download QR code for Test Shell Jacket',
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', {
        name: 'Download QR code for Test Trail Tent',
      }),
    ).toBeNull();
    // Its code still opens, greyed, from the thumbnail.
    expect(
      screen.getByRole('button', { name: 'Show QR code for Test Trail Tent' }),
    ).toBeInTheDocument();
  });

  it('lists the selected passport’s versions, newest first, each to its page', async () => {
    renderWithProviders(<PassportsView />);

    const panel = await screen.findByRole('complementary', {
      name: 'Test Shell Jacket',
    });
    expect(
      within(panel).getByRole('heading', { name: 'Version history' }),
    ).toBeInTheDocument();
    const versions = await within(panel).findAllByRole('link', {
      name: /^Version \d/,
    });
    expect(versions.map((link) => link.getAttribute('href'))).toEqual([
      '/products/p1/versions/3',
      '/products/p1/versions/2',
      '/products/p1/versions/1',
    ]);
    // When each was published, and by whom; the live one says so.
    const at = (date: string) => formatsFor('en').dateTime(new Date(date));
    expect(versions[0]).toHaveAccessibleName(
      `Version 3 · Live · ${at('2026-12-13T12:00:00.000Z')} · Elena Rossi`,
    );
    expect(versions[1]).toHaveAccessibleName(
      `Version 2 · ${at('2026-11-19T12:00:00.000Z')} · Marco Bianchi`,
    );
  });

  it('still lists a withdrawn passport’s versions', async () => {
    const fetch = stubApi({
      ...LIST,
      data: [...LIST.data, UNPUBLISHED],
      meta: { ...LIST.meta, total: 3 },
      counts: { all: 3, active: 1, withdrawn: 2 },
    });
    // Its versions arrive when the test lets them.
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const answer = fetch.getMockImplementation()!;
    fetch.mockImplementation(async (request: Request) => {
      if (request.url.includes('/api/products/p3/versions')) await held;
      return answer(request);
    });
    const { user } = renderWithProviders(<PassportsView />);
    const first = await screen.findByRole('complementary', {
      name: 'Test Shell Jacket',
    });
    await within(first).findAllByRole('link', { name: /^Version \d/ });

    await user.click(screen.getByRole('button', { name: /^Test Wool Beanie/ }));

    const panel = screen.getByRole('complementary', {
      name: 'Test Wool Beanie',
    });
    // While they load, the last passport's versions don't stand in for them.
    expect(
      within(panel).getByRole('status', { name: 'Loading versions' }),
    ).toBeInTheDocument();
    expect(
      within(panel).queryByRole('link', { name: /^Version \d/ }),
    ).toBeNull();

    release();
    const versions = await within(panel).findAllByRole('link', {
      name: /^Version \d/,
    });
    expect(versions.map((link) => link.getAttribute('href'))).toEqual([
      '/products/p3/versions/2',
      '/products/p3/versions/1',
    ]);
    // Withdrawn, so none of them is live.
    expect(within(panel).queryByText(/Live/)).toBeNull();
  });

  it('says a deleted product’s versions come back once it is restored', async () => {
    const fetch = stubApi();
    const { user } = renderWithProviders(<PassportsView />);
    await screen.findByRole('complementary', { name: 'Test Shell Jacket' });

    await user.click(screen.getByRole('button', { name: /^Test Trail Tent/ }));

    const panel = screen.getByRole('complementary', {
      name: 'Test Trail Tent',
    });
    expect(
      within(panel).getByText(
        'Its versions show again once the product is restored.',
      ),
    ).toBeInTheDocument();
    expect(
      within(panel).queryByRole('link', { name: /^Version \d/ }),
    ).toBeNull();
    // The API reads no versions of a deleted product: none are asked for.
    expect(
      fetch.mock.calls.some(([request]) =>
        request.url.includes('/api/products/p2/versions'),
      ),
    ).toBe(false);
  });

  it('says so when the versions can’t be loaded, with a way to try again', async () => {
    const fetch = stubApi();
    const answer = fetch.getMockImplementation()!;
    fetch.mockImplementation(async (request: Request) =>
      request.url.includes('/versions')
        ? jsonResponse(500, { title: 'Internal Server Error', status: 500 })
        : answer(request),
    );
    renderWithProviders(<PassportsView />);

    const panel = await screen.findByRole('complementary', {
      name: 'Test Shell Jacket',
    });
    expect(
      await within(panel).findByText('Couldn’t load the versions.'),
    ).toBeInTheDocument();
    expect(
      within(panel).getByRole('button', { name: 'Try again' }),
    ).toBeInTheDocument();
  });
});

describe('PassportsView in Italian', () => {
  it('lists the passports in Italian, with Italian dates and numbers', async () => {
    renderWithProviders(<PassportsView />, { locale: 'it' });

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Passaporti dei prodotti',
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('2 passaporti · 1 attivo · 1 ritirato'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: 'Prima pubblicazione' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Passaporto selezionato')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Esporta PDF' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Mostra il codice QR di Test Shell Jacket',
      }),
    ).toBeInTheDocument();
    // Dates and numbers follow the language.
    expect(screen.getByText('1.284')).toBeInTheDocument();
    expect(screen.getByText('13 dic 2026')).toBeInTheDocument();
    expect(
      screen.getByText('Prodotto eliminato il 12 dic 2026'),
    ).toBeInTheDocument();
    // An administrator may restore the deleted product.
    expect(
      await screen.findByRole('button', {
        name: 'Ripristina il prodotto Test Trail Tent',
      }),
    ).toBeInTheDocument();
  });

  it('says in Italian where a withdrawn passport’s code now leads', async () => {
    const { user } = renderWithProviders(<PassportsView />, { locale: 'it' });

    await user.click(
      await screen.findByRole('button', { name: /^Test Trail Tent/ }),
    );

    expect(
      within(
        screen.getByRole('complementary', { name: 'Test Trail Tent' }),
      ).getByText(
        'Questo passaporto è ritirato: il codice QR e il link mostrano ‘Questo passaporto non è più disponibile’.',
      ),
    ).toBeInTheDocument();
  });

  it('lists the versions in Italian', async () => {
    renderWithProviders(<PassportsView />, { locale: 'it' });

    const panel = await screen.findByRole('complementary', {
      name: 'Test Shell Jacket',
    });
    expect(
      within(panel).getByRole('heading', { name: 'Cronologia versioni' }),
    ).toBeInTheDocument();
    const [latest] = await within(panel).findAllByRole('link', {
      name: /^Versione \d/,
    });
    expect(latest).toHaveAccessibleName(
      `Versione 3 · Online · ${formatsFor('it').dateTime(new Date('2026-12-13T12:00:00.000Z'))} · Elena Rossi`,
    );
  });
});
