import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PassportWithdrawn } from '@/features/passports/components/PassportGone';
import { PassportView } from '@/features/passports/components/PassportView';
import { ViewBeacon } from '@/features/passports/components/ViewBeacon';
import { lookUpPassport } from '@/features/passports/server';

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
  // The page itself shows "We can’t find this passport" (not-found.tsx). Its
  // static shell has already been sent, so the status stays 200: noindex
  // keeps it out of search results, and the API answers 404 itself.
  if (lookup.kind === 'not-found') {
    return {
      title: { absolute: 'Passport not found' },
      robots: { index: false },
    };
  }
  if (lookup.kind === 'withdrawn') {
    return {
      title: { absolute: 'Passport no longer available' },
      robots: { index: false },
    };
  }

  const { organization, product, coverImage, passport } = lookup.passport;
  const title = `${product.name} · Product Passport`;
  const description = product.description
    ? summary(product.description)
    : `The digital product passport of ${product.name} by ${organization.name}.`;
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
 * /passport/{publicId}: what a product's link and QR code open, for anyone.
 * Rendered on the server from the live version; a withdrawn passport says who
 * withdrew it and when, and an unknown one is a 404. A visit is counted from
 * the browser (ViewBeacon), once per session.
 */
export default function PassportPage({
  params,
}: PageProps<'/passport/[publicId]'>) {
  return (
    <Suspense fallback={<PassportSkeleton />}>
      <Passport params={params} />
    </Suspense>
  );
}

async function Passport({
  params,
}: Pick<PageProps<'/passport/[publicId]'>, 'params'>) {
  const { publicId } = await params;
  const lookup = await lookUpPassport(publicId);
  if (lookup.kind === 'not-found') notFound();
  if (lookup.kind === 'withdrawn') {
    return <PassportWithdrawn passport={lookup.withdrawn} />;
  }
  return (
    <>
      <ViewBeacon publicId={publicId} />
      <PassportView passport={lookup.passport} exportPdf />
    </>
  );
}

function PassportSkeleton() {
  return (
    <Box
      role="status"
      aria-busy="true"
      aria-label="Loading the passport"
      sx={{ minHeight: '100vh', bgcolor: 'background.default' }}
    >
      <Box
        sx={{
          height: 61,
          bgcolor: 'background.paper',
          borderBottom: 1,
          borderColor: 'divider',
        }}
      />
      <Box
        sx={{
          maxWidth: 1120,
          mx: 'auto',
          p: '32px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: 5,
        }}
      >
        <Skeleton variant="rounded" height={380} sx={{ borderRadius: 4 }} />
        <Skeleton variant="rounded" width={420} height={36} />
        <Skeleton variant="rounded" height={180} />
      </Box>
    </Box>
  );
}
