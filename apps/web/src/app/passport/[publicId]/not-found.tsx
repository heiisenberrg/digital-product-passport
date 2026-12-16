'use client';

import { PassportNotFound } from '@/features/passports/components/PassportGone';
import { useLocale } from '@/i18n/I18nProvider';

/**
 * An unknown or malformed passport link: the design's "We can’t find this
 * passport". Next prebuilds this and sends it with every passport page, so it
 * can't read the cookie on the server: like other prebuilt pages, it takes
 * the language in the browser.
 */
export default function PassportNotFoundPage() {
  return <PassportNotFound locale={useLocale()} />;
}
