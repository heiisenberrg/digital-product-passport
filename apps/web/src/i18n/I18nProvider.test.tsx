/** @vitest-environment happy-dom */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  I18nProvider,
  useFormats,
  useLocale,
  useMessages,
  useSetLocale,
} from './I18nProvider';

/** Shows a word, a number and the language, with a way to switch. */
function Consumer() {
  const t = useMessages();
  const fmt = useFormats();
  const locale = useLocale();
  const setLocale = useSetLocale();
  return (
    <div>
      <p>{t.common.language}</p>
      <p>{fmt.number(14.2)}</p>
      <p>Showing {locale}</p>
      <button type="button" onClick={() => setLocale('it')}>
        Switch
      </button>
    </div>
  );
}

const html = document.documentElement;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('I18nProvider', () => {
  it('shows English when no language is saved', () => {
    render(
      <I18nProvider>
        <Consumer />
      </I18nProvider>,
    );

    expect(screen.getByText('Language')).toBeInTheDocument();
    expect(screen.getByText('14.2')).toBeInTheDocument();
    expect(screen.getByText('Showing en')).toBeInTheDocument();
  });

  it('switches to Italian in place, saves the choice and tells the browser', async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider>
        <Consumer />
      </I18nProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Switch' }));

    expect(screen.getByText('Lingua')).toBeInTheDocument();
    expect(screen.getByText('14,2')).toBeInTheDocument();
    expect(document.cookie).toContain('locale=it');
    expect(html.lang).toBe('it');
  });

  it('shows the saved Italian once mounted and lifts the pre-paint hiding', async () => {
    document.cookie = 'locale=it; Path=/';
    html.setAttribute('data-locale-pending', '');

    render(
      <I18nProvider>
        <Consumer />
      </I18nProvider>,
    );

    expect(await screen.findByText('Lingua')).toBeInTheDocument();
    expect(html).not.toHaveAttribute('data-locale-pending');
  });

  it('hydrates the prebuilt English without errors, then shows Italian', async () => {
    // The page is prebuilt with no cookie, so in English.
    const container = document.createElement('div');
    container.innerHTML = renderToString(
      <I18nProvider>
        <Consumer />
      </I18nProvider>,
    );
    document.body.append(container);
    expect(container).toHaveTextContent('Language');

    document.cookie = 'locale=it; Path=/';
    const consoleError = vi.spyOn(console, 'error');
    render(
      <I18nProvider>
        <Consumer />
      </I18nProvider>,
      { container, hydrate: true },
    );

    expect(await screen.findByText('Lingua')).toBeInTheDocument();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('starts in initialLocale when no language is saved', () => {
    render(
      <I18nProvider initialLocale="it">
        <Consumer />
      </I18nProvider>,
    );

    expect(screen.getByText('Lingua')).toBeInTheDocument();
  });

  it('falls back to English outside a provider, where switching does nothing', async () => {
    const user = userEvent.setup();
    render(<Consumer />);

    await user.click(screen.getByRole('button', { name: 'Switch' }));

    expect(screen.getByText('Language')).toBeInTheDocument();
    expect(document.cookie).not.toContain('locale=');
  });
});
