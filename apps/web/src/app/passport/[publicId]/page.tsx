import type { Metadata } from 'next';
import {
  PassportNotFound,
  PassportWithdrawn,
} from '@/features/passports/components/PassportGone';
import { PassportView } from '@/features/passports/components/PassportView';
import { ViewBeacon } from '@/features/passports/components/ViewBeacon';
import { lookUpPassport } from '@/features/passports/server';
import { messagesFor } from '@/i18n/messages';
import { getLocale } from '@/i18n/server';

/** Long enough for a search result or a link preview, cut at a word. */
function summary(text: string, max = 160): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' ')).trimEnd()}…`;
}

export async function generateMetadata({
  params,
}: PageProps<'/passport/[publicId]'>): Promise<Metadata> {
  const { publicId } = await params;
  const lookup = await lookUpPassport(publicId);
  // Per visit already (the lookup above), so in the visitor's language.
  const t = messagesFor(await getLocale()).passport.meta;
  // The page itself shows "We can’t find this passport". Its static shell has
  // already been sent, so the status stays 200: noindex keeps it out of search
  // results, and the API answers 404 itself.
  if (lookup.kind === 'not-found') {
    return {
      title: { absolute: t.notFound },
      robots: { index: false },
    };
  }
  if (lookup.kind === 'withdrawn') {
    return {
      title: { absolute: t.gone },
      robots: { index: false },
    };
  }

  const { organization, product, coverImage, passport } = lookup.passport;
  const title = t.title(product.name);
  const description = product.description
    ? summary(product.description)
    : t.description(product.name, organization.name);
  // The API's file paths, as this site serves them to link previews.
  const origin = passport ? new URL(passport.url).origin : null;
  return {
    title: { absolute: title },
    description,
    alternates: passport ? { canonical: passport.url } : undefined,
    openGraph: {
      type: 'website',
      title,
      description,
      siteName: organization.name,
      url: passport?.url,
      images:
        coverImage && origin
          ? [
              {
                url: `${origin}/api${coverImage.url}`,
                alt: coverImage.altText ?? product.name,
              },
            ]
          : undefined,
    },
  };
}

/**
 * Rendered whole before anything is sent, not streamed in parts: a part that
 * streams in later arrives hidden, and only a script puts it in place. A QR
 * code may open this page in any browser, with scripts or without. The cost:
 * the page shows once the passport is read (one cached API call), with no
 * skeleton meanwhile.
 */
export const instant = false;

/**
 * /passport/{publicId}: what a product's link and QR code open, for anyone.
 * Rendered on the server from the live version, per visit, in the language of
 * the visitor's cookie; a withdrawn passport says who withdrew it and when,
 * and an unknown or malformed link says it can't be found. A visit is counted
 * from the browser (ViewBeacon), once per session.
 */
export default async function PassportPage({
  params,
}: PageProps<'/passport/[publicId]'>) {
  const { publicId } = await params;
  const lookup = await lookUpPassport(publicId);
  // The language switch's router.refresh() renders the page again in the new
  // language.
  const locale = await getLocale();
  // Rendered here, not by notFound(): once the shell is sent, notFound() leaves
  // an empty page that a script fills in, blank with scripts off.
  if (lookup.kind === 'not-found') return <PassportNotFound locale={locale} />;
  if (lookup.kind === 'withdrawn') {
    return <PassportWithdrawn passport={lookup.withdrawn} locale={locale} />;
  }
  return (
    <>
      <ViewBeacon publicId={publicId} />
      <PassportView
        passport={lookup.passport}
        locale={locale}
        exportPdf
        languageSwitch
      />
    </>
  );
}
