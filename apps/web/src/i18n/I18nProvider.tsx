'use client';

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from 'react';
import { type Formats, formatsFor } from './format';
import {
  type Locale,
  LOCALE_COOKIE,
  LOCALE_PENDING_ATTRIBUTE,
  toLocale,
} from './locale';
import { type Messages, messagesFor } from './messages';

const ONE_YEAR = 60 * 60 * 24 * 365;

/** The language the switch saved in this browser, if any. */
function savedLocale(): Locale | undefined {
  const cookie = document.cookie
    .split('; ')
    .find((pair) => pair.startsWith(`${LOCALE_COOKIE}=`));
  return cookie === undefined
    ? undefined
    : toLocale(cookie.slice(LOCALE_COOKIE.length + 1));
}

// The cookie is where the language lives; providers listen for the switch.
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Saves the language for a year, tells the browser, and re-renders. */
function saveLocale(next: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${next}; Path=/; Max-Age=${ONE_YEAR}; SameSite=Lax`;
  document.documentElement.lang = next;
  listeners.forEach((listener) => listener());
}

interface LocaleContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
}

// Without a provider (a component test that has none): English, and
// switching does nothing.
const LocaleContext = createContext<LocaleContextValue>({
  locale: 'en',
  setLocale: () => {},
});

interface I18nProviderProps {
  children: ReactNode;
  /** The language when none is saved, as the server renders it. */
  initialLocale?: Locale;
}

/**
 * The interface's language, for every client component below.
 *
 * Pages are prebuilt in English, so the server and hydration render
 * `initialLocale`; React then re-renders at once in the language saved in the
 * cookie. useSyncExternalStore is React's way to read a value that lives
 * outside it: the third argument is what the server rendered, so hydration
 * matches. Switching saves the cookie and re-renders in place, no reload.
 */
export function I18nProvider({
  children,
  initialLocale = 'en',
}: I18nProviderProps) {
  const locale = useSyncExternalStore(
    subscribe,
    () => savedLocale() ?? initialLocale,
    () => initialLocale,
  );

  // Once the page shows the saved language, lift LocaleScript's hiding.
  // Setting lang again undoes React's dev-only remount, which resets <html>.
  useEffect(() => {
    if (locale !== (savedLocale() ?? initialLocale)) return;
    document.documentElement.lang = locale;
    document.documentElement.removeAttribute(LOCALE_PENDING_ATTRIBUTE);
  }, [locale, initialLocale]);

  const value = useMemo(() => ({ locale, setLocale: saveLocale }), [locale]);
  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

/** The interface's language: "en" or "it". */
export function useLocale(): Locale {
  return useContext(LocaleContext).locale;
}

/** Switches the language: saves it, sets <html lang>, re-renders in place. */
export function useSetLocale(): (next: Locale) => void {
  return useContext(LocaleContext).setLocale;
}

/** The words in the current language: `t.common.save`. */
export function useMessages(): Messages {
  return messagesFor(useLocale());
}

/** Dates, numbers and countries in the current language: `fmt.shortDate(date)`. */
export function useFormats(): Formats {
  return formatsFor(useLocale());
}
