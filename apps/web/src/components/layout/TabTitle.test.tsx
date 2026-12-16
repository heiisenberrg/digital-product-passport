/** @vitest-environment happy-dom */
import { act, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSetLocale } from '@/i18n/I18nProvider';
import { renderWithProviders } from '@/test/render';
import { TabTitle, tabTitleKey } from './TabTitle';

const navigation = vi.hoisted(() => ({ pathname: '/products' }));

vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname,
}));

afterEach(() => {
  document.title = '';
});

type SetLocale = ReturnType<typeof useSetLocale>;

/** The tab title, handing the test a way to switch language. */
function TitleAndSwitch({ onSwitch }: { onSwitch: (set: SetLocale) => void }) {
  onSwitch(useSetLocale());
  return <TabTitle />;
}

describe('tabTitleKey', () => {
  it.each([
    ['/login', 'signIn'],
    ['/products', 'products'],
    ['/products/deleted', 'deletedProducts'],
    ['/products/0b5c/edit', 'editProduct'],
    ['/products/0b5c/versions/3', 'pastVersion'],
    ['/organization/audit-log', 'auditLog'],
  ])('%s is the %s page', (pathname, key) => {
    expect(tabTitleKey(pathname)).toBe(key);
  });

  it('knows no title for an address without a page', () => {
    expect(tabTitleKey('/products/0b5c')).toBeUndefined();
  });
});

describe('TabTitle', () => {
  it('leaves the English metadata title alone', () => {
    document.title = 'Products · DPP Studio';
    renderWithProviders(<TabTitle />);
    expect(document.title).toBe('Products · DPP Studio');
  });

  it('names the page in Italian, even after Next writes the English title', async () => {
    navigation.pathname = '/products/0b5c/edit';
    renderWithProviders(<TabTitle />, { locale: 'it' });
    await waitFor(() =>
      expect(document.title).toBe('Modifica prodotto · DPP Studio'),
    );

    // As a navigation's metadata does, a moment later.
    document.title = 'Edit product · DPP Studio';
    await waitFor(() =>
      expect(document.title).toBe('Modifica prodotto · DPP Studio'),
    );
  });

  it('gives the English title back when switched to English', async () => {
    navigation.pathname = '/settings';
    let setLocale: SetLocale = () => {};
    renderWithProviders(
      <TitleAndSwitch onSwitch={(set) => (setLocale = set)} />,
      { locale: 'it' },
    );
    await waitFor(() =>
      expect(document.title).toBe('Impostazioni · DPP Studio'),
    );

    act(() => setLocale('en'));
    expect(document.title).toBe('Settings · DPP Studio');
  });
});
