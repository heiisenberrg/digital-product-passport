import 'server-only';
import { cookies } from 'next/headers';
import { type Locale, LOCALE_COOKIE, toLocale } from './locale';

/**
 * The visitor's language, from the cookie the switch writes. Only for the
 * parts that already render per visit (the public passport body, the PDF):
 * reading cookies anywhere else would stop a page being prebuilt.
 */
export async function getLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  return toLocale(cookieStore.get(LOCALE_COOKIE)?.value);
}
