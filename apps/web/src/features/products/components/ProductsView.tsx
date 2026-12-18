'use client';

import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import ImageOutlined from '@mui/icons-material/ImageOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import MoreVertOutlined from '@mui/icons-material/MoreVertOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import SearchOffOutlined from '@mui/icons-material/SearchOffOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TableSortLabel from '@mui/material/TableSortLabel';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { type ReactNode, useCallback, useRef, useState } from 'react';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { Pagination } from '@/components/data/Pagination';
import { EmptyState } from '@/components/feedback/EmptyState';
import { StatusPill } from '@/components/feedback/StatusPill';
import { PageHeader } from '@/components/layout/PageHeader';
import { Highlight } from '@/components/search/Highlight';
import { useCurrentUser } from '@/features/auth/session';
import { useFormats, useMessages } from '@/i18n/I18nProvider';
import type { Messages } from '@/i18n/messages';
import { ApiError } from '@/lib/api/client';
import { useSearchText } from '@/lib/search/useSearchText';
import { useUrlState } from '@/lib/search/useUrlState';
import {
  fileSrc,
  type ProductList,
  type ProductSort,
  type ProductSummary,
  useProducts,
} from '../api';
import {
  hasFilters,
  type ProductListState,
  productQuery,
  readProductList,
  writeProductList,
} from '../list-params';
import { DeleteProductDialog } from './DeleteProductDialog';
import { NewProductButton } from './NewProductButton';
import { ProductListNav } from './ProductListNav';
import {
  NO_FILTERS,
  ProductSearchCard,
  useAppliedFilters,
} from './ProductFilters';
import { QrCodeDialog, QrCodeImage, type QrSubject } from './QrCodeDialog';

type SortColumn = Extract<ProductSort, 'name' | 'sku' | 'status' | 'views'>;

/** Each column's first order when chosen: names A–Z, the most viewed first. */
const FIRST_ORDER: Record<SortColumn, 'asc' | 'desc'> = {
  name: 'asc',
  sku: 'asc',
  status: 'asc',
  views: 'desc',
};

/**
 * The Products page: the catalogue, a page at a time, searched, filtered and
 * sorted. Where it is (search, filters, order, page) lives in the address bar,
 * so it can be shared and survives a reload. Reads the URL: render inside
 * <Suspense>.
 */
export function ProductsView() {
  const [state, setState] = useUrlState(readProductList, writeProductList);
  const products = useProducts(productQuery(state));
  const isAdmin = useCurrentUser().data?.role === 'ADMIN';
  const t = useMessages();
  const fmt = useFormats();

  /** A new search, filter, order or page size starts again from page 1. */
  const change = useCallback(
    (next: Partial<ProductListState>) =>
      setState({ ...state, page: 1, ...next }),
    [state, setState],
  );
  // Typing replaces the history entry instead of adding one per word.
  const search = useCallback(
    (q: string) => setState({ ...state, page: 1, q }, 'replace'),
    [state, setState],
  );
  const [text, setText] = useSearchText(state.q, search);

  const [deleting, setDeleting] = useState<{
    key: number;
    open: boolean;
    product: ProductSummary;
  } | null>(null);
  const [showingQr, setShowingQr] = useState<{
    key: number;
    open: boolean;
    product: QrSubject;
  } | null>(null);
  const opened = useRef(0);
  const askDelete = (product: ProductSummary) =>
    setDeleting({ key: ++opened.current, open: true, product });
  const showQr = (product: QrSubject) =>
    setShowingQr({ key: ++opened.current, open: true, product });
  const actions = { isAdmin, onDelete: askDelete, onShowQr: showQr };

  const list = products.data;
  const counts = list?.counts;

  return (
    <Stack sx={{ gap: 5 }}>
      <PageHeader
        title={t.common.products}
        subtitle={
          counts ? (
            counts.all === 0 ? (
              t.catalogue.list.productCount(0)
            ) : (
              [
                t.catalogue.list.productCount(counts.all),
                t.catalogue.list.publishedCount(counts.published),
                t.catalogue.list.draftCount(counts.draft),
                ...(counts.changesPending
                  ? [
                      t.catalogue.list.changesPendingCount(
                        counts.changesPending,
                      ),
                    ]
                  : []),
              ].join(' · ')
            )
          ) : (
            <Skeleton width={280} />
          )
        }
        actions={
          counts &&
          counts.all > 0 && <NewProductButton label={t.catalogue.newProduct} />
        }
      />
      {isAdmin && counts && counts.deleted > 0 && (
        <ProductListNav current="active" deleted={counts.deleted} />
      )}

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
          {t.catalogue.list.loadFailed}
          {products.error instanceof ApiError &&
            ` ${t.catalogue.reference(products.error.body.requestId)}`}
        </Alert>
      ) : !list ? (
        <TableSkeleton />
      ) : list.counts.all === 0 ? (
        <EmptyState
          icon={Inventory2Outlined}
          title={t.catalogue.list.emptyTitle}
          action={<NewProductButton label={t.catalogue.list.createFirst} />}
        >
          {t.catalogue.list.emptyBody}
        </EmptyState>
      ) : (
        <>
          <ProductSearchCard
            text={text}
            onText={setText}
            state={state}
            onChange={change}
          />
          {(state.q !== '' || hasFilters(state)) && <MatchCount list={list} />}
          {list.meta.total === 0 ? (
            <NoResults
              state={state}
              onClearSearch={() => {
                setText('');
                change({ q: '' });
              }}
              onClearFilters={() => change(NO_FILTERS)}
            />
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
              {t.catalogue.list.pastTheEndBody(
                list.meta.total,
                list.meta.totalPages,
              )}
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
              {/* Positioned, so the visually hidden "Not published" stays inside the scrolled card. */}
              <Card
                sx={{
                  display: { xs: 'none', md: 'block' },
                  overflowX: 'auto',
                  position: 'relative',
                }}
              >
                <Table sx={{ minWidth: 980 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ width: '8%' }}>
                        {t.catalogue.image}
                      </TableCell>
                      <SortableHead
                        label={t.catalogue.productName}
                        column="name"
                        state={state}
                        onSort={change}
                        width="26%"
                      />
                      <SortableHead
                        label={t.catalogue.list.skuSerial}
                        column="sku"
                        state={state}
                        onSort={change}
                        width="16%"
                      />
                      <SortableHead
                        label={t.catalogue.filters.status}
                        column="status"
                        state={state}
                        onSort={change}
                        width="14%"
                      />
                      <TableCell sx={{ width: '9%' }}>
                        {t.catalogue.list.qrCode}
                      </TableCell>
                      <SortableHead
                        label={t.common.views}
                        column="views"
                        state={state}
                        onSort={change}
                        width="9%"
                        align="right"
                      />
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
                          <Stack sx={{ gap: 0.5 }}>
                            <ProductLink product={product} query={state.q} />
                            <Typography
                              sx={{ fontSize: 13, color: 'text.secondary' }}
                            >
                              <ProductPlace product={product} />
                            </Typography>
                          </Stack>
                        </TableCell>
                        <TableCell>
                          <Stack sx={{ gap: 0.5 }}>
                            <Typography variant="mono">
                              <Highlight text={product.sku} query={state.q} />
                            </Typography>
                            <Typography
                              variant="mono"
                              sx={{ fontSize: 12, color: 'text.secondary' }}
                            >
                              <Highlight
                                text={product.serialNumber}
                                query={state.q}
                              />
                            </Typography>
                          </Stack>
                        </TableCell>
                        <TableCell>
                          <Stack sx={{ gap: 1, alignItems: 'flex-start' }}>
                            <ProductStatus product={product} link />
                            <Typography
                              sx={{ fontSize: 12, color: 'text.secondary' }}
                            >
                              <StatusLine product={product} />
                            </Typography>
                          </Stack>
                        </TableCell>
                        <TableCell>
                          {product.passport?.status === 'ACTIVE' ? (
                            <QrThumb
                              product={{
                                ...product,
                                passport: product.passport,
                              }}
                              onShow={showQr}
                            />
                          ) : (
                            <Typography
                              sx={{ fontSize: 12, color: 'text.secondary' }}
                            >
                              {product.passport
                                ? t.common.status.withdrawn
                                : t.catalogue.list.onPublish}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell align="right">
                          {product.passport ? (
                            <Typography variant="mono">
                              {fmt.number(product.views)}
                            </Typography>
                          ) : (
                            <Typography
                              variant="mono"
                              sx={{ color: 'text.secondary' }}
                            >
                              <span aria-hidden>—</span>
                              <Box component="span" sx={visuallyHidden}>
                                {t.catalogue.list.notPublished}
                              </Box>
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell align="right">
                          <RowActions product={product} {...actions} />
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
                  <ProductCard
                    key={product.id}
                    product={product}
                    query={state.q}
                    {...actions}
                  />
                ))}
              </Stack>

              <Pagination
                meta={list.meta}
                onPage={(page) => setState({ ...state, page })}
                onPageSize={(pageSize) => change({ pageSize })}
              />
            </Stack>
          )}
        </>
      )}

      {deleting && (
        <DeleteProductDialog
          key={deleting.key}
          open={deleting.open}
          onClose={() =>
            setDeleting((current) => current && { ...current, open: false })
          }
          product={deleting.product}
        />
      )}
      {showingQr && (
        <QrCodeDialog
          key={showingQr.key}
          open={showingQr.open}
          onClose={() =>
            setShowingQr((current) => current && { ...current, open: false })
          }
          product={showingQr.product}
        />
      )}
    </Stack>
  );
}

/** The page before the URL is known: the heading and the table loading. */
export function ProductsSkeleton() {
  const t = useMessages();
  return (
    <Stack sx={{ gap: 5 }}>
      <PageHeader
        title={t.common.products}
        subtitle={<Skeleton width={280} />}
      />
      <TableSkeleton />
    </Stack>
  );
}

/** "7 of 48 products match", announced as the search settles. */
function MatchCount({ list }: { list: ProductList }) {
  const { matched, rest } = useMessages().catalogue.list.matchCount(
    list.meta.total,
    list.counts.all,
  );
  return (
    <Typography role="status" sx={{ fontSize: 14, color: 'dpp.textBody' }}>
      <Box component="strong" sx={{ color: 'text.primary' }}>
        {matched}
      </Box>{' '}
      {rest}
    </Typography>
  );
}

/** Nothing matches: what was asked, and a way back from each part of it. */
function NoResults({
  state,
  onClearSearch,
  onClearFilters,
}: {
  state: ProductListState;
  onClearSearch: () => void;
  onClearFilters: () => void;
}) {
  const applied = useAppliedFilters(state);
  const words = useMessages().catalogue.list;
  return (
    <EmptyState
      icon={SearchOffOutlined}
      title={state.q ? words.noMatchFor(state.q) : words.noMatchForFilters}
      action={
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 2.5,
            justifyContent: 'center',
          }}
        >
          {state.q && (
            <Button variant="outlined" color="inherit" onClick={onClearSearch}>
              {words.clearSearch}
            </Button>
          )}
          {applied.length > 0 && (
            <Button variant="outlined" color="inherit" onClick={onClearFilters}>
              {words.clearFilters}
            </Button>
          )}
        </Box>
      }
    >
      {applied.length > 0 && applied.map(({ label }) => label).join(' · ')}
    </EmptyState>
  );
}

/** "Apparel · Portugal"; an archived category says so. */
function ProductPlace({ product }: { product: ProductSummary }) {
  const t = useMessages();
  const fmt = useFormats();
  const category = product.category.archived
    ? t.catalogue.archived(product.category.name)
    : product.category.name;
  return product.originCountry
    ? `${category} · ${fmt.country(product.originCountry)}`
    : category;
}

/**
 * "v2 · 14 Sep" once published (the live version and when); "Edited 14 Sep"
 * on a draft; "Passport withdrawn" once unpublished.
 */
function StatusLine({ product }: { product: ProductSummary }) {
  const t = useMessages();
  const fmt = useFormats();
  const { passport } = product;
  if (!passport) {
    return (
      <>{t.catalogue.list.edited(fmt.dayMonth(new Date(product.updatedAt)))}</>
    );
  }
  if (passport.status === 'WITHDRAWN') {
    return <>{t.catalogue.list.passportWithdrawn}</>;
  }
  return (
    <>
      v{passport.version} · {fmt.dayMonth(new Date(passport.publishedAt))}
    </>
  );
}

/** The passport while it is public: an unpublished one's link says it's gone. */
function livePassport(product: ProductSummary) {
  return product.passport?.status === 'ACTIVE' ? product.passport : null;
}

/** Why a draft's passport actions are off: the tooltip, and a few words. */
function whyNot(
  product: ProductSummary,
  words: Messages['catalogue']['row'],
): { tip: string; short: string } {
  return product.passport
    ? { tip: words.withdrawnTip, short: words.withdrawnShort }
    : { tip: words.unpublishedTip, short: words.unpublishedShort };
}

/**
 * "Published", "Draft", or "Published · changes pending" when saved edits
 * aren't on the passport yet. With `link`, that last one opens the comparison
 * with the live version.
 */
export function ProductStatus({
  product,
  link = false,
}: {
  product: Pick<ProductSummary, 'id' | 'status' | 'changesPending'>;
  link?: boolean;
}) {
  const t = useMessages();
  if (product.status === 'DRAFT') {
    return <StatusPill tone="draft">{t.common.status.draft}</StatusPill>;
  }
  if (!product.changesPending) {
    return <StatusPill tone="neutral">{t.common.status.published}</StatusPill>;
  }
  return link ? (
    <ChangesPendingLink productId={product.id} />
  ) : (
    <StatusPill tone="draft">{t.catalogue.status.changesPending}</StatusPill>
  );
}

/** The "changes pending" chip as a link to what the next publish would change. */
export function ChangesPendingLink({ productId }: { productId: string }) {
  const words = useMessages().catalogue.status;
  return (
    <Link
      component={NextLink}
      href={`/products/${productId}/compare`}
      underline="none"
      title={words.compareChanges}
      sx={{
        display: 'inline-flex',
        borderRadius: '999px',
        '&:hover > span': { textDecoration: 'underline' },
      }}
    >
      <StatusPill tone="draft">{words.changesPending}</StatusPill>
    </Link>
  );
}

function ProductLink({
  product,
  query,
  fontSize = 14,
}: {
  product: ProductSummary;
  query: string;
  fontSize?: number;
}) {
  return (
    <Link
      component={NextLink}
      href={`/products/${product.id}/edit`}
      underline="hover"
      sx={{ fontSize, fontWeight: 600, color: 'text.primary' }}
    >
      <Highlight text={product.name} query={query} />
    </Link>
  );
}

/**
 * The cover image, or a placeholder until there is one. Decorative: the
 * product's name sits beside it.
 */
export function Thumb({
  cover,
  size,
}: {
  cover: ProductSummary['coverImage'];
  size: number;
}) {
  if (cover) {
    return (
      <Box
        component="img"
        src={fileSrc(cover.url)}
        alt=""
        loading="lazy"
        sx={{
          width: size,
          height: size,
          flex: 'none',
          borderRadius: '8px',
          objectFit: 'cover',
          bgcolor: 'dpp.neutral',
          display: 'block',
        }}
      />
    );
  }
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        flex: 'none',
        borderRadius: '8px',
        bgcolor: 'dpp.neutral',
        color: 'text.secondary',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <ImageOutlined sx={{ fontSize: 20 }} />
    </Box>
  );
}

/**
 * A column the list can be sorted by. The first click sorts it its natural
 * way (A–Z, most viewed first); the next click turns it round.
 */
function SortableHead({
  label,
  column,
  state,
  onSort,
  width,
  align,
}: {
  label: string;
  column: SortColumn;
  state: ProductListState;
  onSort: (change: Partial<ProductListState>) => void;
  width: string;
  align?: 'right';
}) {
  const active = state.sort === column;
  const direction = active
    ? (state.order ?? FIRST_ORDER[column])
    : FIRST_ORDER[column];
  return (
    <TableCell
      align={align}
      sortDirection={active ? direction : false}
      sx={{ width, py: 0, px: 2 }}
    >
      <TableSortLabel
        active={active}
        direction={direction}
        onClick={() =>
          onSort({
            sort: column,
            order: active ? (direction === 'asc' ? 'desc' : 'asc') : undefined,
          })
        }
        sx={{ minHeight: 44, px: 2, borderRadius: '6px' }}
      >
        {label}
      </TableSortLabel>
    </TableCell>
  );
}

interface ActionProps {
  product: ProductSummary;
  isAdmin: boolean;
  onDelete: (product: ProductSummary) => void;
  onShowQr: (product: QrSubject) => void;
}

/** A published row's QR code, small: opens the QR dialog. */
function QrThumb({
  product,
  onShow,
}: {
  product: QrSubject;
  onShow: (product: QrSubject) => void;
}) {
  const words = useMessages().catalogue.row;
  return (
    <ButtonBase
      aria-label={words.showQrOf(product.name)}
      onClick={() => onShow(product)}
      sx={{
        border: 1,
        borderColor: 'divider',
        borderRadius: '6px',
        bgcolor: 'common.white',
        overflow: 'hidden',
      }}
    >
      <QrCodeImage productId={product.id} size={44} />
    </ButtonBase>
  );
}

/** A draft's action that needs a public passport: disabled, with the reason. */
function NotYet({
  label,
  reason,
  children,
}: {
  label: string;
  reason: { tip: string; short: string };
  children: ReactNode;
}) {
  return (
    <Tooltip title={reason.tip}>
      <span>
        <IconButton disabled aria-label={`${label} (${reason.short})`}>
          {children}
        </IconButton>
      </span>
    </Tooltip>
  );
}

function RowActions({ product, isAdmin, onDelete, onShowQr }: ActionProps) {
  const words = useMessages().catalogue.row;
  const passport = livePassport(product);
  return (
    <Box sx={{ display: 'inline-flex', gap: 0.5 }}>
      <IconButton
        component={NextLink}
        href={`/products/${product.id}/edit`}
        aria-label={words.editOf(product.name)}
      >
        <EditOutlined sx={{ fontSize: 20 }} />
      </IconButton>
      {passport ? (
        <IconButton
          component="a"
          href={passport.url}
          target="_blank"
          rel="noopener"
          aria-label={words.openPassportOf(product.name)}
        >
          <OpenInNewOutlined sx={{ fontSize: 20 }} />
        </IconButton>
      ) : (
        <NotYet label={words.openPassport} reason={whyNot(product, words)}>
          <OpenInNewOutlined sx={{ fontSize: 20 }} />
        </NotYet>
      )}
      {passport ? (
        <IconButton
          aria-label={words.downloadQrOf(product.name)}
          onClick={() => onShowQr({ ...product, passport })}
        >
          <DownloadOutlined sx={{ fontSize: 20 }} />
        </IconButton>
      ) : (
        <NotYet label={words.downloadQr} reason={whyNot(product, words)}>
          <DownloadOutlined sx={{ fontSize: 20 }} />
        </NotYet>
      )}
      {isAdmin && (
        <IconButton
          aria-label={words.deleteOf(product.name)}
          onClick={() => onDelete(product)}
          sx={{ color: 'error.main' }}
        >
          <DeleteOutlined sx={{ fontSize: 20 }} />
        </IconButton>
      )}
    </Box>
  );
}

/** Phones: one card per product, its actions in a menu. */
function ProductCard({
  product,
  query,
  isAdmin,
  onDelete,
  onShowQr,
}: ActionProps & { query: string }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const t = useMessages();
  const words = t.catalogue.row;
  const passport = livePassport(product);
  const off = product.passport ? words.withdrawnShort : words.afterPublishing;
  const menuId = `actions-${product.id}`;
  return (
    <Card
      component="li"
      sx={{ p: 3, display: 'flex', gap: 3, alignItems: 'center' }}
    >
      <Thumb cover={product.coverImage} size={56} />
      <Stack sx={{ flex: 1, minWidth: 0, gap: 1 }}>
        <ProductLink product={product} query={query} fontSize={15} />
        <Typography
          variant="mono"
          sx={{ fontSize: 12, color: 'text.secondary' }}
        >
          <Highlight text={product.sku} query={query} />
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
          <ProductStatus product={product} link />
          <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
            <StatusLine product={product} />
          </Typography>
        </Box>
      </Stack>
      <IconButton
        size="large"
        aria-label={words.moreActionsFor(product.name)}
        aria-haspopup="menu"
        aria-expanded={anchor ? 'true' : undefined}
        aria-controls={anchor ? menuId : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        <MoreVertOutlined />
      </IconButton>
      <Menu
        id={menuId}
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          list: { 'aria-label': words.actionsFor(product.name) },
        }}
      >
        <MenuItem component={NextLink} href={`/products/${product.id}/edit`}>
          {t.common.edit}
        </MenuItem>
        {passport ? (
          <MenuItem
            component="a"
            href={passport.url}
            target="_blank"
            rel="noopener"
            onClick={() => setAnchor(null)}
          >
            {words.openPassport}
          </MenuItem>
        ) : (
          <MenuItem disabled>
            {words.openPassport} · {off}
          </MenuItem>
        )}
        {passport ? (
          <MenuItem
            onClick={() => {
              setAnchor(null);
              onShowQr({ ...product, passport });
            }}
          >
            {words.downloadQr}
          </MenuItem>
        ) : (
          <MenuItem disabled>
            {words.downloadQr} · {off}
          </MenuItem>
        )}
        {isAdmin && (
          <MenuItem
            onClick={() => {
              setAnchor(null);
              onDelete(product);
            }}
            sx={{ color: 'error.main' }}
          >
            {t.common.delete}
          </MenuItem>
        )}
      </Menu>
    </Card>
  );
}

function TableSkeleton() {
  const t = useMessages();
  return (
    <Card
      role="status"
      aria-busy="true"
      aria-label={t.catalogue.list.loading}
      sx={{ overflowX: 'auto' }}
    >
      <Stack sx={{ p: 4, gap: 4 }}>
        {[220, 180, 240, 200].map((width) => (
          <Box
            key={width}
            sx={{ display: 'flex', alignItems: 'center', gap: 4 }}
          >
            <Skeleton variant="rounded" width={48} height={48} />
            <Box sx={{ flex: 1 }}>
              <Skeleton width={width} height={16} />
              <Skeleton width={120} height={14} />
            </Box>
            <Skeleton
              variant="rounded"
              width={140}
              height={28}
              sx={{ display: { xs: 'none', md: 'block' } }}
            />
          </Box>
        ))}
      </Stack>
    </Card>
  );
}
