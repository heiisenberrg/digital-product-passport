'use client';

import ContactPageOutlined from '@mui/icons-material/ContactPageOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import RestoreOutlined from '@mui/icons-material/RestoreOutlined';
import SearchOffOutlined from '@mui/icons-material/SearchOffOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Card from '@mui/material/Card';
import IconButton from '@mui/material/IconButton';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { useCallback, useId, useRef, useState } from 'react';
import { Pagination } from '@/components/data/Pagination';
import { SegmentedTabs } from '@/components/data/SegmentedTabs';
import { CopyButton } from '@/components/feedback/CopyButton';
import { EmptyState } from '@/components/feedback/EmptyState';
import { StatusPill } from '@/components/feedback/StatusPill';
import { PageHeader } from '@/components/layout/PageHeader';
import { Highlight } from '@/components/search/Highlight';
import { SearchField } from '@/components/search/SearchField';
import { useCurrentUser } from '@/features/auth/session';
import {
  PassportLinkField,
  QrCodeDialog,
  QrCodeImage,
  qrCodeSrc,
  type QrSubject,
} from '@/features/products/components/QrCodeDialog';
import { RestoreProductDialog } from '@/features/products/components/RestoreProductDialog';
import { UnpublishDialog } from '@/features/products/components/UnpublishDialog';
import { ApiError } from '@/lib/api/client';
import { formatShortDate } from '@/lib/format/date';
import { countOf, formatNumber } from '@/lib/format/number';
import { useSearchText } from '@/lib/search/useSearchText';
import { useUrlState } from '@/lib/search/useUrlState';
import {
  type PassportListItem,
  type PassportStatus,
  usePassports,
} from '../api';
import {
  type PassportListState,
  passportQuery,
  readPassportList,
  writePassportList,
} from '../list-params';
import { PdfButton } from './PdfButton';

type Tab = 'ALL' | PassportStatus;

const STATUS_NAMES: Record<PassportStatus, string> = {
  ACTIVE: 'active',
  WITHDRAWN: 'withdrawn',
};

/**
 * The Passports page: the organization's published passports, a page at a
 * time, with withdrawn ones (and why), and the selected one's QR code and
 * link beside the table. The first passport is selected until another is
 * chosen. The search, status tab and page live in the address bar.
 * Administrators also restore a deleted product from its row and unpublish the
 * selected passport. Reads the URL: render inside <Suspense>.
 */
export function PassportsView() {
  const [state, setState] = useUrlState(readPassportList, writePassportList);
  const passports = usePassports(passportQuery(state));
  /** A new search, tab or page size starts again from page 1. */
  const change = useCallback(
    (next: Partial<PassportListState>) =>
      setState({ ...state, page: 1, ...next }),
    [state, setState],
  );
  const search = useCallback((q: string) => change({ q }), [change]);
  const [text, setText] = useSearchText(state.q, search);
  const resultsId = useId();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showingQr, setShowingQr] = useState<{
    key: number;
    open: boolean;
    subject: QrSubject;
  } | null>(null);
  const [acting, setActing] = useState<{
    key: number;
    open: boolean;
    kind: 'restore' | 'unpublish';
    item: PassportListItem;
  } | null>(null);
  const opened = useRef(0);
  const panelId = useId();
  const isAdmin = useCurrentUser().data?.role === 'ADMIN';
  const act = (kind: 'restore' | 'unpublish', item: PassportListItem) =>
    setActing({ key: ++opened.current, open: true, kind, item });
  const closeAct = () =>
    setActing((current) => current && { ...current, open: false });

  const list = passports.data;
  const counts = list?.counts;
  const rows = list?.data ?? [];
  const selected =
    rows.find((item) => item.publicId === selectedId) ?? rows[0] ?? null;
  const showQr = (item: PassportListItem) =>
    setShowingQr({
      key: ++opened.current,
      open: true,
      subject: subjectOf(item),
    });

  return (
    <Stack sx={{ gap: 5 }}>
      <PageHeader
        title="Product Passports"
        subtitle={
          counts ? (
            counts.all === 0 ? (
              '0 passports'
            ) : (
              `${countOf(counts.all, 'passport')} · ${formatNumber(counts.active)} active · ${formatNumber(counts.withdrawn)} withdrawn`
            )
          ) : (
            <Skeleton width={280} />
          )
        }
        actions={
          counts &&
          counts.all > 0 && (
            <SegmentedTabs<Tab>
              label="Filter passports"
              controls={resultsId}
              value={state.status ?? 'ALL'}
              onChange={(tab) =>
                change({ status: tab === 'ALL' ? undefined : tab })
              }
              tabs={[
                { value: 'ALL', label: 'All', count: counts.all },
                { value: 'ACTIVE', label: 'Active', count: counts.active },
                {
                  value: 'WITHDRAWN',
                  label: 'Withdrawn',
                  count: counts.withdrawn,
                },
              ]}
            />
          )
        }
      />

      {passports.isError ? (
        <Alert
          severity="error"
          action={
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              onClick={() => passports.refetch()}
            >
              Try again
            </Button>
          }
        >
          Couldn’t load the passports.
          {passports.error instanceof ApiError &&
            ` Reference ${passports.error.body.requestId}.`}
        </Alert>
      ) : !list ? (
        <ListSkeleton />
      ) : list.counts.all === 0 ? (
        <EmptyState
          icon={ContactPageOutlined}
          title="No passports yet"
          action={
            <Button
              variant="outlined"
              color="inherit"
              component={NextLink}
              href="/products"
            >
              Go to Products
            </Button>
          }
        >
          Passports appear here when you publish a product.
        </EmptyState>
      ) : (
        <>
          <SearchField
            label="Search passports"
            placeholder="Search by product, SKU or passport ID"
            value={text}
            onChange={setText}
            sx={{ maxWidth: 420 }}
          />
          <Box id={resultsId}>
            {list.meta.total === 0 ? (
              <NoPassports
                state={state}
                onClearSearch={() => {
                  setText('');
                  change({ q: '' });
                }}
                onShowAll={() => change({ status: undefined })}
              />
            ) : !selected ? (
              <EmptyState
                icon={SearchOffOutlined}
                title={`Page ${state.page} is past the end`}
                action={
                  <Button
                    variant="outlined"
                    color="inherit"
                    onClick={() => setState({ ...state, page: 1 })}
                  >
                    Go to the first page
                  </Button>
                }
              >
                {countOf(list.meta.total, 'passport')} match, on{' '}
                {countOf(list.meta.totalPages, 'page')}.
              </EmptyState>
            ) : (
              <Box
                aria-busy={passports.isPlaceholderData}
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'flex-start',
                  gap: 5,
                  opacity: passports.isPlaceholderData ? 0.6 : 1,
                  transition: 'opacity 120ms',
                }}
              >
                <Card sx={{ flex: '999 1 640px', minWidth: 0 }}>
                  <Box
                    sx={{
                      overflowX: 'auto',
                      // Contains the visually hidden labels (absolutely positioned), so
                      // the scroll clips them too instead of widening the page.
                      position: 'relative',
                    }}
                  >
                    <Table aria-label="Passports" sx={{ minWidth: 960 }}>
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ width: '24%' }}>Product</TableCell>
                          <TableCell sx={{ width: '13%' }}>
                            Passport ID
                          </TableCell>
                          <TableCell sx={{ width: '14%' }}>Status</TableCell>
                          <TableCell sx={{ width: '7%' }}>Version</TableCell>
                          <TableCell sx={{ width: '11%' }}>
                            First published
                          </TableCell>
                          <TableCell sx={{ width: '11%' }}>
                            Last published
                          </TableCell>
                          <TableCell align="right" sx={{ width: '7%' }}>
                            Views
                          </TableCell>
                          <TableCell align="right">Actions</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {rows.map((item) => (
                          <PassportRow
                            key={item.publicId}
                            item={item}
                            query={state.q}
                            selected={item.publicId === selected.publicId}
                            panelId={panelId}
                            onSelect={() => setSelectedId(item.publicId)}
                            onShowQr={() => showQr(item)}
                            onRestore={
                              isAdmin ? () => act('restore', item) : undefined
                            }
                          />
                        ))}
                      </TableBody>
                    </Table>
                  </Box>
                  <Pagination
                    meta={list.meta}
                    onPage={(page) => setState({ ...state, page })}
                    onPageSize={(pageSize) => change({ pageSize })}
                    sx={{ px: 4, py: 3, borderTop: 1, borderColor: 'divider' }}
                  />
                </Card>
                <SelectedPassport
                  id={panelId}
                  item={selected}
                  onUnpublish={
                    isAdmin && selected.status === 'ACTIVE'
                      ? () => act('unpublish', selected)
                      : undefined
                  }
                />
              </Box>
            )}
          </Box>
        </>
      )}

      {showingQr && (
        <QrCodeDialog
          key={showingQr.key}
          open={showingQr.open}
          onClose={() =>
            setShowingQr((current) => current && { ...current, open: false })
          }
          product={showingQr.subject}
        />
      )}
      {acting?.kind === 'restore' && (
        <RestoreProductDialog
          key={acting.key}
          open={acting.open}
          onClose={closeAct}
          product={{
            id: acting.item.product.id,
            name: acting.item.product.name,
            // Deleted while published; unpublished first, it stays a draft.
            status:
              acting.item.withdrawal?.reason === 'UNPUBLISHED'
                ? 'DRAFT'
                : 'PUBLISHED',
            passport: acting.item,
          }}
        />
      )}
      {acting?.kind === 'unpublish' && (
        <UnpublishDialog
          key={acting.key}
          open={acting.open}
          onClose={closeAct}
          product={acting.item.product}
          passport={acting.item}
        />
      )}
    </Stack>
  );
}

/** The page before the URL is known: the heading and the table loading. */
export function PassportsSkeleton() {
  return (
    <Stack sx={{ gap: 5 }}>
      <PageHeader
        title="Product Passports"
        subtitle={<Skeleton width={280} />}
      />
      <ListSkeleton />
    </Stack>
  );
}

/**
 * Nothing matches: the search ("No passports match “tent”"), or the tab on its
 * own ("No withdrawn passports"), with the way back from each.
 */
function NoPassports({
  state,
  onClearSearch,
  onShowAll,
}: {
  state: PassportListState;
  onClearSearch: () => void;
  onShowAll: () => void;
}) {
  const status = state.status && STATUS_NAMES[state.status];
  return (
    <EmptyState
      icon={SearchOffOutlined}
      title={
        state.q
          ? `No passports match “${state.q}”`
          : `No ${status ?? ''} passports`
      }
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
              Clear search
            </Button>
          )}
          {state.status && (
            <Button variant="outlined" color="inherit" onClick={onShowAll}>
              Show all passports
            </Button>
          )}
        </Box>
      }
    >
      {state.q
        ? status && `Among the ${status} passports.`
        : state.status === 'WITHDRAWN'
          ? 'A passport is withdrawn when its product is deleted or unpublished.'
          : 'A passport is active while its product is published.'}
    </EmptyState>
  );
}

/** What the QR dialog shows: the product, with this passport. */
function subjectOf(item: PassportListItem): QrSubject {
  return { ...item.product, passport: item };
}

/** "Product deleted 12 Dec 2026" under a withdrawn passport's status. */
function withdrawalText({
  reason,
  at,
}: NonNullable<PassportListItem['withdrawal']>): string {
  const day = formatShortDate(new Date(at));
  return reason === 'PRODUCT_DELETED'
    ? `Product deleted ${day}`
    : `Unpublished ${day}`;
}

function PassportRow({
  item,
  query,
  selected,
  panelId,
  onSelect,
  onShowQr,
  onRestore,
}: {
  item: PassportListItem;
  /** The search, highlighted where it matches. */
  query: string;
  selected: boolean;
  panelId: string;
  onSelect: () => void;
  onShowQr: () => void;
  /** For administrators, on a deleted product's passport. */
  onRestore?: () => void;
}) {
  const { name, sku } = item.product;
  const withdrawn = item.status === 'WITHDRAWN';
  const deleted = item.product.deletedAt !== null;
  const unpublished = !deleted && item.withdrawal?.reason === 'UNPUBLISHED';
  return (
    // Clicking anywhere in the row selects it; the name is the keyboard's way.
    <TableRow
      onClick={onSelect}
      sx={{
        cursor: 'pointer',
        bgcolor: selected ? 'dpp.deactivatedBg' : undefined,
      }}
    >
      <TableCell>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 3 }}>
          <ButtonBase
            aria-label={`Show QR code for ${name}`}
            onClick={onShowQr}
            sx={{
              flex: 'none',
              border: 1,
              borderColor: 'divider',
              borderRadius: '6px',
              bgcolor: 'common.white',
              overflow: 'hidden',
              // A withdrawn passport's code, greyed: it leads to "no longer available".
              '& img': { opacity: withdrawn ? 0.35 : 1 },
            }}
          >
            <QrCodeImage productId={item.product.id} size={40} />
          </ButtonBase>
          <ButtonBase
            aria-pressed={selected}
            aria-controls={panelId}
            onClick={onSelect}
            sx={{
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              textAlign: 'left',
              borderRadius: '4px',
            }}
          >
            <Box
              component="span"
              sx={{
                fontWeight: 600,
                color: withdrawn ? 'dpp.textBody' : 'text.primary',
              }}
            >
              <Highlight text={name} query={query} />
            </Box>
            <Typography
              component="span"
              variant="mono"
              sx={{
                fontSize: 12,
                color: 'text.secondary',
                whiteSpace: 'nowrap',
              }}
            >
              <Highlight text={sku} query={query} />
            </Typography>
          </ButtonBase>
        </Box>
      </TableCell>
      <TableCell>
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
          <Typography variant="mono">
            <Highlight text={item.publicId.slice(0, 8)} query={query} />
          </Typography>
          <CopyButton
            value={item.publicId}
            label={`Copy full passport ID for ${name}`}
            size={32}
          />
        </Box>
      </TableCell>
      <TableCell>
        <Stack sx={{ gap: 1, alignItems: 'flex-start' }}>
          {withdrawn ? (
            <StatusPill tone="withdrawn">Withdrawn</StatusPill>
          ) : (
            <StatusPill tone="neutral">Active</StatusPill>
          )}
          {item.withdrawal && (
            <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
              {withdrawalText(item.withdrawal)}
            </Typography>
          )}
        </Stack>
      </TableCell>
      <TableCell>
        <Typography variant="mono">v{item.version}</Typography>
      </TableCell>
      <TableCell>{formatShortDate(new Date(item.firstPublishedAt))}</TableCell>
      <TableCell>{formatShortDate(new Date(item.publishedAt))}</TableCell>
      <TableCell align="right">
        <Typography variant="mono">{formatNumber(item.views)}</Typography>
      </TableCell>
      <TableCell align="right">
        <Box sx={{ display: 'inline-flex', gap: 0.5 }}>
          <IconButton
            component="a"
            href={item.url}
            target="_blank"
            rel="noopener"
            aria-label={`Open passport for ${name} (opens in a new tab)`}
          >
            <OpenInNewOutlined sx={{ fontSize: 20 }} />
          </IconButton>
          <IconButton
            aria-label={`Download QR code for ${name}`}
            onClick={onShowQr}
          >
            <DownloadOutlined sx={{ fontSize: 20 }} />
          </IconButton>
          {deleted && onRestore && (
            <Button
              variant="outlined"
              color="inherit"
              size="small"
              startIcon={<RestoreOutlined />}
              aria-label={`Restore product ${name}`}
              onClick={onRestore}
              sx={{ ml: 1.5, px: 2.5 }}
            >
              Restore product
            </Button>
          )}
          {unpublished && (
            <Button
              component={NextLink}
              href={`/products/${item.product.id}/edit`}
              variant="outlined"
              color="inherit"
              size="small"
              aria-label={`Open editor for ${name}`}
              sx={{ ml: 1.5, px: 2.5 }}
            >
              Open editor
            </Button>
          )}
        </Box>
      </TableCell>
    </TableRow>
  );
}

/**
 * Beside the table: the selected passport's code, link and downloads (its
 * PDF while it is active), and Unpublish for administrators while it is.
 */
function SelectedPassport({
  id,
  item,
  onUnpublish,
}: {
  id: string;
  item: PassportListItem;
  onUnpublish?: () => void;
}) {
  const headingId = useId();
  const productId = item.product.id;
  return (
    <Card
      component="aside"
      id={id}
      aria-labelledby={headingId}
      sx={{
        flex: '1 1 320px',
        minWidth: 0,
        p: 5,
        display: 'flex',
        flexDirection: 'column',
        gap: '18px',
      }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Typography
          component="span"
          sx={{
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: 'text.secondary',
          }}
        >
          Selected passport
        </Typography>
        <Typography
          id={headingId}
          component="h2"
          sx={{ m: 0, fontSize: 18, lineHeight: '26px', fontWeight: 600 }}
        >
          {item.product.name}
        </Typography>
      </Box>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'center',
          p: 4,
          border: 1,
          borderColor: 'divider',
          borderRadius: '10px',
          bgcolor: 'common.white',
        }}
      >
        <QrCodeImage productId={productId} size={168} />
      </Box>
      <PassportLinkField url={item.url} singleLine />
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
        <Button
          variant="outlined"
          color="inherit"
          href={qrCodeSrc(productId, { format: 'png' })}
          download
          sx={{ flex: '1 1 120px' }}
        >
          Download PNG
        </Button>
        <Button
          variant="outlined"
          color="inherit"
          href={qrCodeSrc(productId, { format: 'svg' })}
          download
          sx={{ flex: '1 1 120px' }}
        >
          Download SVG
        </Button>
      </Box>
      {item.status === 'ACTIVE' && (
        <PdfButton publicId={item.publicId} icon={<DescriptionOutlined />}>
          Export PDF
        </PdfButton>
      )}
      {onUnpublish && (
        <Button variant="outlined" color="inherit" onClick={onUnpublish}>
          Unpublish
        </Button>
      )}
    </Card>
  );
}

function ListSkeleton() {
  return (
    <Card role="status" aria-busy="true" aria-label="Loading passports">
      <Stack sx={{ p: 4, gap: 4 }}>
        {[220, 180, 240, 200].map((width) => (
          <Box
            key={width}
            sx={{ display: 'flex', alignItems: 'center', gap: 4 }}
          >
            <Skeleton variant="rounded" width={40} height={40} />
            <Box sx={{ flex: 1 }}>
              <Skeleton width={width} height={16} />
              <Skeleton width={120} height={14} />
            </Box>
            <Skeleton variant="rounded" width={80} height={22} />
          </Box>
        ))}
      </Stack>
    </Card>
  );
}
