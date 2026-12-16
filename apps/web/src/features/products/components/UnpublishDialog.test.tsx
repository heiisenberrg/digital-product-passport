/** @vitest-environment happy-dom */
import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Locale } from '@/i18n/locale';
import { jsonResponse, renderWithProviders } from '@/test/render';
import { UnpublishDialog } from './UnpublishDialog';

const PRODUCT = { id: 'p1', name: 'Hemsedal Ski Gloves' };
const REFUSED = 'Only a published product can be unpublished.';

let fetch: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Opens the dialog and confirms; the API answers 409 unless told otherwise. */
async function unpublish(locale: Locale, answer = conflict()) {
  fetch.mockResolvedValue(answer);
  const onClose = vi.fn();
  const { user } = renderWithProviders(
    <UnpublishDialog
      open
      onClose={onClose}
      product={PRODUCT}
      passport={{ version: 3 }}
    />,
    { locale },
  );
  return { user, onClose };
}

function conflict() {
  return jsonResponse(409, {
    type: 'about:blank',
    title: 'Conflict',
    status: 409,
    detail: REFUSED,
    instance: '/products/p1/unpublish',
    requestId: 'req-1',
    code: 'conflict',
  });
}

describe('UnpublishDialog', () => {
  it('asks in Italian and, when refused, puts an Italian heading before the API’s sentence', async () => {
    const { user } = await unpublish('it');

    expect(
      screen.getByRole('alertdialog', {
        name: 'Vuoi ritirare Hemsedal Ski Gloves?',
      }),
    ).toHaveTextContent(
      'Una nuova pubblicazione riattiva il passaporto come versione 4.',
    );
    await user.click(screen.getByRole('button', { name: 'Ritira' }));

    expect(
      await screen.findByText(`Ritiro non riuscito. ${REFUSED}`),
    ).toBeInTheDocument();
  });

  it('shows the API’s sentence alone in English, as before', async () => {
    const { user } = await unpublish('en');

    await user.click(screen.getByRole('button', { name: 'Unpublish' }));

    expect(await screen.findByText(REFUSED)).toBeInTheDocument();
  });

  it('says so in Italian once it is withdrawn', async () => {
    const { user, onClose } = await unpublish(
      'it',
      jsonResponse(200, { id: 'p1' }),
    );

    await user.click(screen.getByRole('button', { name: 'Ritira' }));

    expect(
      await screen.findByText('Hai ritirato “Hemsedal Ski Gloves”.'),
    ).toBeInTheDocument();
    expect(onClose).toHaveBeenCalledOnce();
  });
});
