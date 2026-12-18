/** @vitest-environment happy-dom */
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, renderWithProviders } from '@/test/render';
import type { Product, PublishReadiness } from '../api';
import { ProductEditorHeader } from './ProductEditorHeader';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));

/** Version 3 is live and shows the saved product data. */
const PRODUCT: Product = {
  id: 'p1',
  name: 'Test Shell Jacket',
  sku: 'TST-0001',
  serialNumber: 'TS0001-00001',
  status: 'PUBLISHED',
  category: { id: 'c1', name: 'Apparel', archived: false },
  originCountry: null,
  coverImage: null,
  passport: {
    publicId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
    url: 'https://dpp.example.com/passport/7c9e6679-7425-40de-944b-e07fc1f90ae7',
    status: 'ACTIVE',
    version: 3,
    firstPublishedAt: '2026-10-02T08:00:00.000Z',
    publishedAt: '2026-12-13T08:46:00.000Z',
    withdrawnAt: null,
  },
  views: 0,
  changesPending: false,
  updatedAt: '2026-12-13T08:46:00.000Z',
  deletedAt: null,
  description: null,
  productionDate: null,
  createdAt: '2026-10-01T08:00:00.000Z',
};

const READY = { ready: true, missing: 0 } as PublishReadiness;

/** The API's sentence when the live version already shows the same content. */
const NOTHING_NEW = 'Nothing new to publish: v3 already shows this.';

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const path = new URL(request.url).pathname;
      if (path === '/api/products/p1/publish') {
        return jsonResponse(409, {
          type: 'urn:dpp:error:conflict',
          title: 'This clashes with its current state.',
          status: 409,
          detail: NOTHING_NEW,
        });
      }
      // Who is signed in: an editor, so no More actions.
      return jsonResponse(200, {
        id: 'u1',
        name: 'Marco Bianchi',
        email: 'marco@example.test',
        role: 'EDITOR',
        isActive: true,
        lastLoginAt: null,
        createdAt: '2026-01-05T09:00:00Z',
      });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderHeader(product: Product, locale: 'en' | 'it' = 'en') {
  return renderWithProviders(
    <ProductEditorHeader
      mode="edit"
      product={product}
      section="general"
      readiness={READY}
    />,
    { locale },
  );
}

/** Publish v4 from the header, then confirms it in the dialog. */
async function publishAgain(locale: 'en' | 'it', label: string) {
  const { user } = renderHeader(PRODUCT, locale);
  await user.click(screen.getByRole('button', { name: label }));
  const dialog = screen.getByRole('dialog');
  await user.click(within(dialog).getByRole('button', { name: label }));
  return dialog;
}

describe('ProductEditorHeader', () => {
  // The editor can't see a new company profile, so the API decides.
  it('says in the publish dialog when the live version already shows it all', async () => {
    const dialog = await publishAgain('en', 'Publish v4');

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      NOTHING_NEW,
    );
    // The dialog's Close (its corner ✕ is named Close too) takes the focus.
    expect(document.activeElement?.textContent).toBe('Close');
  });

  it('says it in Italian, over the API’s sentence', async () => {
    const dialog = await publishAgain('it', 'Pubblica v4');

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent(
      `Impossibile completare l’operazione.${NOTHING_NEW}`,
    );
    expect(within(alert).getByText(NOTHING_NEW)).toHaveAttribute('lang', 'en');
  });
});
