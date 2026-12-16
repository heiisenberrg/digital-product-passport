'use client';

import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import RestoreOutlined from '@mui/icons-material/RestoreOutlined';
import SearchOffOutlined from '@mui/icons-material/SearchOffOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Pagination } from '@/components/data/Pagination';
import { EmptyState } from '@/components/feedback/EmptyState';
import { StatusPill } from '@/components/feedback/StatusPill';
import { PageHeader } from '@/components/layout/PageHeader';
import { useFormats, useMessages } from '@/i18n/I18nProvider';
import { ApiError } from '@/lib/api/client';
import {
  pageFrom,
  pageSizeFrom,
  type Params,
  queryOf,
} from '@/lib/search/list-params';
import { useUrlState } from '@/lib/search/useUrlState';
import { type ProductSummary, useProducts } from '../api';
import { NewProductButton } from './NewProductButton';
import { ProductListNav } from './ProductListNav';
import { Thumb } from './ProductsView';
import { RestoreProductDialog } from './RestoreProductDialog';

interface DeletedListState {
  page: number;
  pageSize: number;
}

/** ?page=2&rows=50; nothing else to remember on this page. */
function readDeletedList(params: Params): DeletedListState {
  return { page: pageFrom(params), pageSize: pageSizeFrom(params) };
}

function writeDeletedList(state: DeletedListState): URLSearchParams {
  return queryOf({ page: state.page, rows: state.pageSize });
}

/**
 * Products › Deleted, for administrators: the deleted products, most recently
 * deleted first, each with Restore. Reads the URL: render inside <Suspense>.
 */
export function DeletedProductsView() {
  const router = useRouter();
  const t = useMessages();
  const words = t.catalogue.deleted;
  const [state, setState] = useUrlState(readDeletedList, writeDeletedList);
  const products = useProducts({ deleted: 'only', ...state });
  const [restoring, setRestoring] = useState<{
    key: number;
    open: boolean;
    product: ProductSummary;
  } | null>(null);
  const opened = useRef(0);
  const askRestore = (product: ProductSummary) =>
    setRestoring({ key: ++opened.current, open: true, product });

  const list = products.data;

  return (
    <Stack sx={{ gap: 5 }}>
      <PageHeader
        title={t.common.products}
        subtitle={words.subtitle}
        actions={<NewProductButton label={t.catalogue.newProduct} />}
      />
      <ProductListNav current="deleted" deleted={list?.counts.deleted} />
      <Typography sx={{ fontSize: 14, color: 'dpp.textBody' }}>
        {words.intro}
      </Typography>

      {products.isError ? (
        <Alert
          severity="error"
          action={
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              onClick={() => products.refetch()}
            >
              {t.common.retry}
            </Button>
          }
        >
          {words.loadFailed}
          {products.error instanceof ApiError &&
            ` ${t.catalogue.reference(products.error.body.requestId)}`}
        </Alert>
      ) : !list ? (
        <DeletedSkeleton />
      ) : list.meta.total === 0 ? (
        <EmptyState
          icon={DeleteOutlined}
          title={words.emptyTitle}
          action={
            <Button
              component={NextLink}
              href="/products"
              variant="outlined"
              color="inherit"
            >
              {words.backToProducts}
            </Button>
          }
        >
          {words.emptyBody}
        </EmptyState>
      ) : list.data.length === 0 ? (
        <EmptyState
          icon={SearchOffOutlined}
          title={t.catalogue.pastTheEnd(state.page)}
          action={
            <Button
              variant="outlined"
              color="inherit"
              onClick={() => setState({ ...state, page: 1 })}
            >
              {t.catalogue.firstPage}
            </Button>
          }
        >
          {words.pastTheEndBody(list.meta.total, list.meta.totalPages)}
        </EmptyState>
      ) : (
        <Stack
          aria-busy={products.isPlaceholderData}
          sx={{
            gap: 4,
            opacity: products.isPlaceholderData ? 0.6 : 1,
            transition: 'opacity 120ms',
          }}
        >
          <Card
            sx={{ display: { xs: 'none', md: 'block' }, overflowX: 'auto' }}
          >
            <Table sx={{ minWidth: 960 }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ width: '8%' }}>
                    {t.catalogue.image}
                  </TableCell>
                  <TableCell sx={{ width: '24%' }}>
                    {t.catalogue.productName}
                  </TableCell>
                  <TableCell sx={{ width: '14%' }}>{words.sku}</TableCell>
                  <TableCell sx={{ width: '15%' }}>
                    {t.common.serialNumber}
                  </TableCell>
                  <TableCell sx={{ width: '15%' }}>
                    {words.deletedColumn}
                  </TableCell>
                  <TableCell sx={{ width: '12%' }}>
                    {t.common.passport}
                  </TableCell>
                  <TableCell align="right">{t.catalogue.actions}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {list.data.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell>
                      <Thumb cover={product.coverImage} size={48} />
                    </TableCell>
                    <TableCell>
                      <Typography
                        sx={{
                          fontSize: 14,
                          fontWeight: 600,
                          color: 'dpp.textBody',
                        }}
                      >
                        {product.name}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="mono">{product.sku}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="mono">
                        {product.serialNumber}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <DeletedOn product={product} />
                    </TableCell>
                    <TableCell>
                      <PassportState product={product} />
                    </TableCell>
                    <TableCell align="right">
                      <RestoreButton product={product} onRestore={askRestore} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <Stack
            component="ul"
            sx={{
              display: { xs: 'flex', md: 'none' },
              gap: 3,
              listStyle: 'none',
              m: 0,
              p: 0,
            }}
          >
            {list.data.map((product) => (
              <Card
                key={product.id}
                component="li"
                sx={{ p: 3, display: 'flex', gap: 3, alignItems: 'center' }}
              >
                <Thumb cover={product.coverImage} size={56} />
                <Stack sx={{ flex: 1, minWidth: 0, gap: 1 }}>
                  <Typography sx={{ fontSize: 15, fontWeight: 600 }}>
                    {product.name}
                  </Typography>
                  <Typography
                    variant="mono"
                    sx={{ fontSize: 12, color: 'text.secondary' }}
                  >
                    {product.sku} · {product.serialNumber}
                  </Typography>
                  <Box
                    sx={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: 2.5,
                      fontSize: 13,
                      color: 'text.secondary',
                    }}
                  >
                    <PassportState product={product} />
                    <span>
                      <DeletedOn product={product} />
                    </span>
                  </Box>
                </Stack>
                <RestoreButton product={product} onRestore={askRestore} />
              </Card>
            ))}
          </Stack>

          <Pagination
            meta={list.meta}
            onPage={(page) => setState({ ...state, page })}
            onPageSize={(pageSize) => setState({ page: 1, pageSize })}
          />
        </Stack>
      )}

      {restoring && (
        <RestoreProductDialog
          key={restoring.key}
          open={restoring.open}
          onClose={() =>
            setRestoring((current) => current && { ...current, open: false })
          }
          product={restoring.product}
          // Back in the product list, where it is now on top: edited just now.
          onRestored={() => router.push('/products')}
        />
      )}
    </Stack>
  );
}

/** "Deleted 12 Dec 2026". */
function DeletedOn({ product }: { product: ProductSummary }) {
  const t = useMessages();
  const fmt = useFormats();
  return product.deletedAt
    ? t.catalogue.deleted.deletedOn(fmt.shortDate(new Date(product.deletedAt)))
    : '';
}

/** "Withdrawn" while deleted; a draft never had a passport to withdraw. */
function PassportState({ product }: { product: ProductSummary }) {
  const t = useMessages();
  return product.passport ? (
    <StatusPill tone="withdrawn">{t.common.status.withdrawn}</StatusPill>
  ) : (
    <Typography component="span" sx={{ fontSize: 13, color: 'dpp.textBody' }}>
      {t.catalogue.deleted.noPassport}
    </Typography>
  );
}

function RestoreButton({
  product,
  onRestore,
}: {
  product: ProductSummary;
  onRestore: (product: ProductSummary) => void;
}) {
  const t = useMessages();
  return (
    <Button
      variant="outlined"
      color="inherit"
      size="small"
      startIcon={<RestoreOutlined />}
      aria-label={t.catalogue.deleted.restoreOf(product.name)}
      onClick={() => onRestore(product)}
    >
      {t.common.restore}
    </Button>
  );
}

function DeletedSkeleton() {
  const t = useMessages();
  return (
    <Card
      role="status"
      aria-busy="true"
      aria-label={t.catalogue.deleted.loading}
      sx={{ p: 4 }}
    >
      <Stack sx={{ gap: 4 }}>
        {[220, 180].map((width) => (
          <Box
            key={width}
            sx={{ display: 'flex', alignItems: 'center', gap: 4 }}
          >
            <Skeleton variant="rounded" width={48} height={48} />
            <Box sx={{ flex: 1 }}>
              <Skeleton width={width} height={16} />
              <Skeleton width={120} height={14} />
            </Box>
          </Box>
        ))}
      </Stack>
    </Card>
  );
}

/** The page before the URL is known. */
export function DeletedProductsSkeleton() {
  const t = useMessages();
  return (
    <Stack sx={{ gap: 5 }}>
      <PageHeader
        title={t.common.products}
        subtitle={t.catalogue.deleted.subtitle}
      />
      <DeletedSkeleton />
    </Stack>
  );
}
