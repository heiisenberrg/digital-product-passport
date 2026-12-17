/** @vitest-environment happy-dom */
import { act, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSetLocale } from '@/i18n/I18nProvider';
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

type SetLocale = ReturnType<typeof useSetLocale>;

/** Hands the test a way to switch language. */
function LanguageSwitch({ onSwitch }: { onSwitch: (set: SetLocale) => void }) {
  onSwitch(useSetLocale());
  return null;
}

/** Opens the dialog and confirms; the API answers 409 unless told otherwise. */
async function unpublish(locale: Locale, answer = conflict()) {
  fetch.mockResolvedValue(answer);
  const onClose = vi.fn();
  let setLocale: SetLocale = () => {};
  const { user } = renderWithProviders(
    <>
      <LanguageSwitch onSwitch={(set) => (setLocale = set)} />
      <UnpublishDialog
        open
        onClose={onClose}
        product={PRODUCT}
        passport={{ version: 3 }}
      />
    </>,
    { locale },
  );
  return { user, onClose, switchTo: (next: Locale) => setLocale(next) };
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

    // The open dialog hides the rest of the page, the toast included.
    const toast = await screen.findByRole('alert', { hidden: true });
    expect(
      within(toast).getByText('Impossibile completare l’operazione.'),
    ).not.toHaveAttribute('lang');
    // The API's sentence, read out as English.
    expect(within(toast).getByText(REFUSED)).toHaveAttribute('lang', 'en');
  });

  it('words the refusal again when the language switches', async () => {
    const { user, switchTo } = await unpublish('it');
    await user.click(screen.getByRole('button', { name: 'Ritira' }));
    const toast = await screen.findByRole('alert', { hidden: true });

    act(() => switchTo('en'));

    // English shows the API's sentence alone, with no Italian left.
    expect(within(toast).getByText(REFUSED)).toBeInTheDocument();
    expect(toast).not.toHaveTextContent(/Ritiro|Impossibile/);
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
