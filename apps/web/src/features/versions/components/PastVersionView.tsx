'use client';

import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import Box from '@mui/material/Box';
import Breadcrumbs from '@mui/material/Breadcrumbs';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { useParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PassportView } from '@/features/passports/components/PassportView';
import { type Product, useProduct } from '@/features/products/api';
import {
  LoadError,
  ProductNotFound,
} from '@/features/products/components/ProductEditor';
import { useFormats, useLocale, useMessages } from '@/i18n/I18nProvider';
import type { Messages } from '@/i18n/messages';
import { ApiError } from '@/lib/api/client';
import { type PassportVersion, useVersion } from '../api';

/** /products/{id}/versions/{n}: one published version, as its page showed it. */
export function PastVersionView() {
  const params = useParams<{ id: string; version: string }>();
  const product = useProduct(params.id);
  const version = parseVersion(params.version);

  if (product.isPending) return <PastVersionSkeleton />;
  if (product.isError) {
    return isMissing(product.error) ? (
      <ProductNotFound />
    ) : (
      <LoadError onRetry={() => void product.refetch()} />
    );
  }
  if (version === null) return <VersionNotFound product={product.data} />;
  return <Loaded product={product.data} version={version} />;
}

function Loaded({ product, version }: { product: Product; version: number }) {
  const t = useMessages();
  const locale = useLocale();
  const fmt = useFormats();
  const shown = useVersion(product, version);

  if (shown.isPending) return <PastVersionSkeleton />;
  if (shown.isError) {
    return isMissing(shown.error) ? (
      <VersionNotFound product={product} />
    ) : (
      <LoadError onRetry={() => void shown.refetch()} />
    );
  }
  return (
    <Stack sx={{ gap: 4 }}>
      <VersionBreadcrumb
        product={product}
        current={t.publishing.versionN(version)}
      />
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 3,
          alignItems: 'center',
          justifyContent: 'space-between',
          px: 4,
          py: 3.5,
          borderRadius: '10px',
          bgcolor: 'dpp.warnBg',
          border: 1,
          borderColor: 'dpp.draftBg',
          color: 'dpp.warnBody',
        }}
      >
        <Typography sx={{ fontSize: 14, lineHeight: '20px', color: 'inherit' }}>
          <Box component="strong" sx={{ color: 'dpp.warnText' }}>
            {t.publishing.pastVersion.publishedBy(
              version,
              fmt.shortDate(new Date(shown.data.publishedAt)),
              shown.data.publishedBy,
            )}
          </Box>{' '}
          {liveNote(product, shown.data, t)}
        </Typography>
        <Button
          component={NextLink}
          href={`/products/${product.id}/edit`}
          color="inverse"
        >
          {t.publishing.backToEditor}
        </Button>
      </Box>
      <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
        {t.publishing.pastVersion.backOfficeOnly}
      </Typography>
      <Box
        sx={{
          borderRadius: '12px',
          border: 1,
          borderColor: 'dpp.borderStrong',
          overflow: 'hidden',
        }}
      >
        <PassportView
          passport={shown.data.passport}
          locale={locale}
          animate={false}
        />
      </Box>
    </Stack>
  );
}

/** Whether this is the live passport, and if not, which one is. */
function liveNote(
  product: Product,
  version: PassportVersion,
  t: Messages,
): string {
  const words = t.publishing.pastVersion;
  if (version.live) return words.isLive;
  if (product.passport?.status === 'ACTIVE') {
    return words.notLive(product.passport.version);
  }
  return words.notLiveWithdrawn;
}

/** Products / {name} / {current}. */
export function VersionBreadcrumb({
  product,
  current,
}: {
  product: Pick<Product, 'id' | 'name'>;
  current: ReactNode;
}) {
  const t = useMessages();
  return (
    <Breadcrumbs
      aria-label={t.publishing.pastVersion.breadcrumb}
      sx={{ fontSize: 13 }}
    >
      <Link
        component={NextLink}
        href="/products"
        underline="hover"
        sx={{ color: 'text.primary', fontWeight: 500 }}
      >
        {t.common.products}
      </Link>
      <Link
        component={NextLink}
        href={`/products/${product.id}/edit`}
        underline="hover"
        sx={{
          color: 'text.primary',
          fontWeight: 500,
          overflowWrap: 'anywhere',
        }}
      >
        {product.name}
      </Link>
      <Typography
        aria-current="page"
        sx={{ fontSize: 13, color: 'text.secondary' }}
      >
        {current}
      </Typography>
    </Breadcrumbs>
  );
}

export function VersionNotFound({ product }: { product: Product }) {
  const t = useMessages();
  const words = t.publishing.pastVersion;
  return (
    <Box sx={{ mt: 12 }}>
      <EmptyState
        icon={HistoryOutlined}
        headingLevel="h1"
        title={words.notFound}
        action={
          <Button
            component={NextLink}
            href={`/products/${product.id}/edit`}
            color="inverse"
          >
            {t.publishing.backToEditor}
          </Button>
        }
      >
        {product.passport
          ? words.hasVersions(product.name, product.passport.version)
          : words.notPublished(product.name)}
      </EmptyState>
    </Box>
  );
}

export function PastVersionSkeleton() {
  const t = useMessages();
  return (
    <Stack
      role="status"
      aria-busy="true"
      aria-label={t.publishing.pastVersion.loading}
      sx={{ gap: 4 }}
    >
      <Skeleton variant="rounded" width={260} height={12} />
      <Skeleton variant="rounded" height={64} />
      <Skeleton
        variant="rounded"
        height={14}
        sx={{ width: 420, maxWidth: '100%' }}
      />
      <Skeleton variant="rounded" height={480} />
    </Stack>
  );
}

/** A version number from the URL: 1 or more, digits only. */
export function parseVersion(text: string | null | undefined): number | null {
  if (!text || !/^[1-9]\d{0,8}$/.test(text)) return null;
  return Number(text);
}

/** A 404, or a 400 for a malformed id: to the person, the same dead link. */
export function isMissing(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.status === 404 || error.status === 400)
  );
}
