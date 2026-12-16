'use client';

import { usePathname } from 'next/navigation';
import { Suspense, useEffect } from 'react';
import { useLocale } from '@/i18n/I18nProvider';
import { type Messages, messagesFor } from '@/i18n/messages';

type TabTitleKey = keyof Messages['shell']['tabTitles'];

/**
 * Each page with a metadata title, by its address (the folders under app/),
 * and that title's key in the word file. `[^/]+` is any one segment, such as
 * a product's id.
 */
const PAGES: [RegExp, TabTitleKey][] = [
  [/^\/login$/, 'signIn'],
  [/^\/dashboard$/, 'dashboard'],
  [/^\/products$/, 'products'],
  [/^\/products\/deleted$/, 'deletedProducts'],
  [/^\/products\/new$/, 'newProduct'],
  [/^\/products\/[^/]+\/edit$/, 'editProduct'],
  [/^\/products\/[^/]+\/materials$/, 'materials'],
  [/^\/products\/[^/]+\/sustainability$/, 'sustainability'],
  [/^\/products\/[^/]+\/images$/, 'images'],
  [/^\/products\/[^/]+\/documents$/, 'documents'],
  [/^\/products\/[^/]+\/certifications$/, 'certifications'],
  [/^\/products\/[^/]+\/preview$/, 'preview'],
  [/^\/products\/[^/]+\/compare$/, 'compareVersions'],
  [/^\/products\/[^/]+\/versions\/[^/]+$/, 'pastVersion'],
  [/^\/passports$/, 'passports'],
  [/^\/analytics$/, 'analytics'],
  [/^\/users$/, 'users'],
  [/^\/categories$/, 'categories'],
  [/^\/organization$/, 'organization'],
  [/^\/organization\/audit-log$/, 'auditLog'],
  [/^\/settings$/, 'settings'],
];

/** The title key of the page at `pathname`; undefined for one not listed. */
export function tabTitleKey(pathname: string): TabTitleKey | undefined {
  return PAGES.find(([pattern]) => pattern.test(pathname))?.[1];
}

/**
 * In Italian, the browser tab names the page in Italian: "Prodotti · DPP
 * Studio". The pages' metadata stays English, so they stay prebuilt. Renders
 * nothing. It reads the address, so it waits in its own Suspense: on a page
 * whose address is known only per request (/products/{id}/edit), the rest of
 * the frame is still prebuilt.
 */
export function TabTitle() {
  return (
    <Suspense fallback={null}>
      <PageTabTitle />
    </Suspense>
  );
}

function PageTabTitle() {
  const locale = useLocale();
  const key = tabTitleKey(usePathname());

  useEffect(() => {
    if (locale === 'en' || key === undefined) return;
    const translated = `${messagesFor(locale).shell.tabTitles[key]} · DPP Studio`;
    const english = `${messagesFor('en').shell.tabTitles[key]} · DPP Studio`;

    // Next writes the English title on every navigation, sometimes after this
    // effect has run: watching <head> puts the translated one back.
    const apply = () => {
      if (document.title !== translated) document.title = translated;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => {
      observer.disconnect();
      // Switched back to English: the title the page's metadata gives.
      if (document.title === translated) document.title = english;
    };
  }, [locale, key]);

  return null;
}
