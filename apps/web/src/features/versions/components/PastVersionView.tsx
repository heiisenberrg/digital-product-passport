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
import { ApiError } from '@/lib/api/client';
import { formatShortDate } from '@/lib/format/date';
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
      <VersionBreadcrumb product={product} current={`Version ${version}`} />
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
            Version {version} · published{' '}
            {formatShortDate(new Date(shown.data.publishedAt))} by{' '}
            {shown.data.publishedBy}.
          </Box>{' '}
          {liveNote(product, shown.data)}
        </Typography>
        <Button
          component={NextLink}
          href={`/products/${product.id}/edit`}
          color="inverse"
        >
          Back to editor
        </Button>
      </Box>
      <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
        Only the back office can see past versions. The public page always shows
        the live one.
      </Typography>
      <Box
        sx={{
          borderRadius: '12px',
          border: 1,
          borderColor: 'dpp.borderStrong',
          overflow: 'hidden',
        }}
      >
        <PassportView passport={shown.data.passport} />
      </Box>
    </Stack>
  );
}

/** Whether this is the live passport, and if not, which one is. */
function liveNote(product: Product, version: PassportVersion): string {
  if (version.live) return 'This is the live passport.';
  if (product.passport?.status === 'ACTIVE') {
    return `This isn’t the live passport; the live version is ${product.passport.version}.`;
  }
  return 'This isn’t the live passport: the passport is withdrawn.';
}

/** Products / {name} / {current}. */
export function VersionBreadcrumb({
  product,
  current,
}: {
  product: Pick<Product, 'id' | 'name'>;
  current: ReactNode;
}) {
  return (
    <Breadcrumbs aria-label="Breadcrumb" sx={{ fontSize: 13 }}>
      <Link
        component={NextLink}
        href="/products"
        underline="hover"
        sx={{ color: 'text.primary', fontWeight: 500 }}
      >
        Products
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
  return (
    <Box sx={{ mt: 12 }}>
      <EmptyState
        icon={HistoryOutlined}
        headingLevel="h1"
        title="This version doesn’t exist."
        action={
          <Button
            component={NextLink}
            href={`/products/${product.id}/edit`}
            color="inverse"
          >
            Back to editor
          </Button>
        }
      >
        {product.passport
          ? `${product.name} has versions 1 to ${product.passport.version}.`
          : `${product.name} hasn’t been published yet.`}
      </EmptyState>
    </Box>
  );
}

export function PastVersionSkeleton() {
  return (
    <Stack
      role="status"
      aria-busy="true"
      aria-label="Loading version"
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
