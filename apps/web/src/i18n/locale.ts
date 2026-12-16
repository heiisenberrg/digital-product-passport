/** The interface's languages. English is the default; Italian only by choice. */
export type Locale = 'en' | 'it';

/**
 * The cookie the language switch writes ("en" or "it"). The browser reads it
 * (I18nProvider, LocaleScript), and so does the server for the parts it renders
 * per visit (server.ts).
 */
export const LOCALE_COOKIE = 'locale';

/** On <html> while a page prebuilt in English waits to show the saved language. */
export const LOCALE_PENDING_ATTRIBUTE = 'data-locale-pending';

/** A cookie value as a language: "it" is Italian; anything else, or none, English. */
export function toLocale(value: string | null | undefined): Locale {
  return value === 'it' ? 'it' : 'en';
}
