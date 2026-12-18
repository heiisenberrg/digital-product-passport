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
import Link from '@mui/material/Link';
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
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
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
  WithdrawnNote,
} from '@/features/products/components/QrCodeDialog';
import { RestoreProductDialog } from '@/features/products/components/RestoreProductDialog';
import { UnpublishDialog } from '@/features/products/components/UnpublishDialog';
import { useVersionHistory } from '@/features/versions/api';
import { VersionBadge } from '@/features/versions/components/VersionHistoryDrawer';
import { useFormats, useMessages } from '@/i18n/I18nProvider';
import { ApiError } from '@/lib/api/client';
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

/**
 * The Passports page: the organization's published passports, a page at a
 * time, with withdrawn ones (and why), and the selected one's QR code and
 * link beside the table. The first passport is selected until another is
 * chosen. The search, status tab and page live in the address bar.
 * Administrators also restore a deleted product from its row and unpublish the
 * selected passport. Reads the URL: render inside <Suspense>.
 */
export function PassportsView() {
  const t = useMessages();
  const [state, setState] = useUrlState(readPassportList, writePassportList);
  const passports = usePassports(passportQuery(state));
  /** A new search, tab or page size starts again from page 1. */
  const change = useCallback(
    (next: Partial<PassportListState>) =>
      setState({ ...state, page: 1, ...next }),
    [state, setState],
  );
  // Typing replaces the history entry instead of adding one per word.
  const search = useCallback(
    (q: string) => setState({ ...state, page: 1, q }, 'replace'),
    [state, setState],
  );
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
        title={t.passport.list.title}
        subtitle={
          counts ? (
            t.passport.list.summary(counts.all, counts.active, counts.withdrawn)
          ) : (
            <Skeleton width={280} />
          )
        }
        actions={
          counts &&
          counts.all > 0 && (
            <SegmentedTabs<Tab>
              label={t.passport.list.filter}
              controls={resultsId}
              value={state.status ?? 'ALL'}
              onChange={(tab) =>
                change({ status: tab === 'ALL' ? undefined : tab })
              }
              tabs={[
                {
                  value: 'ALL',
                  label: t.passport.list.tabs.all,
                  count: counts.all,
                },
                {
                  value: 'ACTIVE',
                  label: t.passport.list.tabs.active,
                  count: counts.active,
                },
                {
                  value: 'WITHDRAWN',
                  label: t.passport.list.tabs.withdrawn,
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
              {t.common.retry}
            </Button>
          }
        >
          {t.passport.list.loadFailed}
          {passports.error instanceof ApiError &&
            t.passport.list.reference(passports.error.body.requestId)}
        </Alert>
      ) : !list ? (
        <ListSkeleton />
      ) : list.counts.all === 0 ? (
        <EmptyState
          icon={ContactPageOutlined}
          title={t.passport.list.noneYet}
          action={
            <Button
              variant="outlined"
              color="inherit"
              component={NextLink}
              href="/products"
            >
              {t.passport.list.goToProducts}
            </Button>
          }
        >
          {t.passport.list.appearWhenPublished}
        </EmptyState>
      ) : (
        <>
          <SearchField
            label={t.passport.list.searchLabel}
            placeholder={t.passport.list.searchPlaceholder}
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
                title={t.passport.list.pastEnd(state.page)}
                action={
                  <Button
                    variant="outlined"
                    color="inherit"
                    onClick={() => setState({ ...state, page: 1 })}
                  >
                    {t.passport.list.firstPage}
                  </Button>
                }
              >
                {t.passport.list.matchesOnPages(
                  list.meta.total,
                  list.meta.totalPages,
                )}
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
                    <Table
                      aria-label={t.common.passports}
                      sx={{
                        // Beside the selected passport at 1440 px the card is
                        // about 780 px wide: tighter cells, and headers that
                        // wrap when they must, so every column fits in it.
                        minWidth: 720,
                        '& .MuiTableCell-root': { px: 2 },
                        '& .MuiTableCell-head': { whiteSpace: 'normal' },
                      }}
                    >
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ width: '24%' }}>
                            {t.common.product}
                          </TableCell>
                          <TableCell sx={{ width: '13%' }}>
                            {t.passport.passportId}
                          </TableCell>
                          <TableCell sx={{ width: '14%' }}>
                            {t.passport.status}
                          </TableCell>
                          <TableCell sx={{ width: '7%' }}>
                            {t.common.version}
                          </TableCell>
                          <TableCell sx={{ width: '11%' }}>
                            {t.passport.firstPublished}
                          </TableCell>
                          <TableCell sx={{ width: '11%' }}>
                            {t.passport.list.lastPublished}
                          </TableCell>
                          <TableCell align="right" sx={{ width: '7%' }}>
                            {t.common.views}
                          </TableCell>
                          <TableCell align="right">
                            {t.passport.list.actions}
                          </TableCell>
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
  const t = useMessages();
  return (
    <Stack sx={{ gap: 5 }}>
      <PageHeader
        title={t.passport.list.title}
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
  const t = useMessages();
  return (
    <EmptyState
      icon={SearchOffOutlined}
      title={
        state.q
          ? t.passport.list.noneMatch(state.q)
          : t.passport.list.noneIn[state.status ?? 'ALL']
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
              {t.passport.list.clearSearch}
            </Button>
          )}
          {state.status && (
            <Button variant="outlined" color="inherit" onClick={onShowAll}>
              {t.passport.list.showAll}
            </Button>
          )}
        </Box>
      }
    >
      {state.q
        ? state.status && t.passport.list.among[state.status]
        : state.status === 'WITHDRAWN'
          ? t.passport.list.whenWithdrawn
          : t.passport.list.whenActive}
    </EmptyState>
  );
}

/** What the QR dialog shows: the product, with this passport. */
function subjectOf(item: PassportListItem): QrSubject {
  return { ...item.product, passport: item };
}

/** "Product deleted 12 Dec 2026" under a withdrawn passport's status. */
function WithdrawalText({
  withdrawal: { reason, at },
}: {
  withdrawal: NonNullable<PassportListItem['withdrawal']>;
}) {
  const t = useMessages();
  const day = useFormats().shortDate(new Date(at)).replaceAll(' ', '\u00a0');
  return reason === 'PRODUCT_DELETED'
    ? t.passport.list.productDeleted(day)
    : t.passport.list.unpublishedOn(day);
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
  const t = useMessages();
  const fmt = useFormats();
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
            aria-label={t.passport.list.showQr(name)}
            onClick={onShowQr}
            sx={{
              flex: 'none',
              border: 1,
              borderColor: 'divider',
              borderRadius: '6px',
              bgcolor: 'common.white',
              overflow: 'hidden',
            }}
          >
            <QrCodeImage
              productId={item.product.id}
              size={40}
              withdrawn={withdrawn}
            />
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
            label={t.passport.list.copyId(name)}
            size={32}
          />
        </Box>
      </TableCell>
      <TableCell>
        <Stack sx={{ gap: 1, alignItems: 'flex-start' }}>
          {withdrawn ? (
            <StatusPill tone="withdrawn">
              {t.common.status.withdrawn}
            </StatusPill>
          ) : (
            <StatusPill tone="neutral">{t.passport.active}</StatusPill>
          )}
          {item.withdrawal && (
            <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
              <WithdrawalText withdrawal={item.withdrawal} />
            </Typography>
          )}
        </Stack>
      </TableCell>
      <TableCell>
        <Typography variant="mono">v{item.version}</Typography>
      </TableCell>
      <TableCell sx={{ whiteSpace: 'nowrap' }}>
        {fmt.shortDate(new Date(item.firstPublishedAt))}
      </TableCell>
      <TableCell sx={{ whiteSpace: 'nowrap' }}>
        {fmt.shortDate(new Date(item.publishedAt))}
      </TableCell>
      <TableCell align="right">
        <Typography variant="mono">{fmt.number(item.views)}</Typography>
      </TableCell>
      <TableCell align="right">
        {/* A narrow column puts Restore or Open editor under the icons, its
            label on two lines if need be. */}
        <Box
          sx={{
            display: 'inline-flex',
            flexWrap: 'wrap',
            justifyContent: 'flex-end',
            gap: 0.5,
          }}
        >
          <IconButton
            component="a"
            href={item.url}
            target="_blank"
            rel="noopener"
            aria-label={t.passport.list.openPassport(name)}
          >
            <OpenInNewOutlined sx={{ fontSize: 20 }} />
          </IconButton>
          {/* A withdrawn passport's code has nothing to download: the
              thumbnail still opens it, greyed. */}
          {!withdrawn && (
            <IconButton
              aria-label={t.passport.list.downloadQr(name)}
              onClick={onShowQr}
            >
              <DownloadOutlined sx={{ fontSize: 20 }} />
            </IconButton>
          )}
          {deleted && onRestore && (
            <Button
              variant="outlined"
              color="inherit"
              size="small"
              startIcon={<RestoreOutlined />}
              aria-label={t.passport.list.restoreProductOf(name)}
              onClick={onRestore}
              sx={{ ml: 1.5, px: 2.5, whiteSpace: 'normal' }}
            >
              {t.passport.list.restoreProduct}
            </Button>
          )}
          {unpublished && (
            <Button
              component={NextLink}
              href={`/products/${item.product.id}/edit`}
              variant="outlined"
              color="inherit"
              size="small"
              aria-label={t.passport.list.openEditorFor(name)}
              sx={{ ml: 1.5, px: 2.5, whiteSpace: 'normal' }}
            >
              {t.passport.list.openEditor}
            </Button>
          )}
        </Box>
      </TableCell>
    </TableRow>
  );
}

/**
 * Beside the table: the selected passport's code and link, its downloads and
 * PDF while it is active, its versions, and Unpublish for administrators
 * while it is. A withdrawn one's code is greyed, with a note on where it
 * leads now.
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
  const t = useMessages();
  const headingId = useId();
  const productId = item.product.id;
  const active = item.status === 'ACTIVE';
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
          {t.passport.list.selected}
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
        <QrCodeImage productId={productId} size={168} withdrawn={!active} />
      </Box>
      {!active && <WithdrawnNote />}
      <PassportLinkField url={item.url} singleLine />
      {active && (
        <>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
            <Button
              variant="outlined"
              color="inherit"
              href={qrCodeSrc(productId, { format: 'png' })}
              download
              sx={{ flex: '1 1 120px' }}
            >
              {t.passport.list.downloadPng}
            </Button>
            <Button
              variant="outlined"
              color="inherit"
              href={qrCodeSrc(productId, { format: 'svg' })}
              download
              sx={{ flex: '1 1 120px' }}
            >
              {t.passport.list.downloadSvg}
            </Button>
          </Box>
          <PdfButton publicId={item.publicId} icon={<DescriptionOutlined />}>
            {t.passport.list.exportPdf}
          </PdfButton>
        </>
      )}
      {/* One per product: while the next list loads, the hook keeps the
          last one on screen, and it mustn't be another product's. */}
      <PassportVersions key={productId} item={item} />
      {onUnpublish && (
        <Button variant="outlined" color="inherit" onClick={onUnpublish}>
          {t.passport.list.unpublish}
        </Button>
      )}
    </Card>
  );
}

/**
 * "Version history": every published version, newest first, each linking to
 * its page, with when and by whom it was published. The API reads no
 * versions of a deleted product, so its history waits for a restore.
 */
function PassportVersions({ item }: { item: PassportListItem }) {
  const t = useMessages();
  const fmt = useFormats();
  const words = t.publishing.history;
  const headingId = useId();
  const { id, deletedAt } = item.product;
  const history = useVersionHistory(
    // The versions change when the passport is published or withdrawn.
    { id, updatedAt: item.withdrawal?.at ?? item.publishedAt },
    { enabled: deletedAt === null },
  );
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Typography
        id={headingId}
        component="h3"
        sx={{ m: 0, fontSize: 14, fontWeight: 600 }}
      >
        {t.publishing.versionHistory}
      </Typography>
      {deletedAt !== null ? (
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
          {t.passport.list.versionsAfterRestore}
        </Typography>
      ) : history.isPending ? (
        <Stack
          role="status"
          aria-busy="true"
          aria-label={words.loading}
          sx={{ gap: 2.5, py: 2.5 }}
        >
          {[0, 1, 2].map((row) => (
            <Skeleton key={row} variant="rounded" height={24} />
          ))}
        </Stack>
      ) : history.isError ? (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => void history.refetch()}
            >
              {t.common.retry}
            </Button>
          }
        >
          {words.failed}
        </Alert>
      ) : (
        <Box
          component="ol"
          aria-labelledby={headingId}
          sx={{ m: 0, p: 0, listStyle: 'none' }}
        >
          {history.data.versions.map((version) => (
            <Box
              component="li"
              key={version.version}
              sx={{
                borderBottom: 1,
                borderColor: 'dpp.separator',
                '&:last-of-type': { borderBottom: 0 },
              }}
            >
              <Link
                component={NextLink}
                href={`/products/${id}/versions/${version.version}`}
                color="inherit"
                underline="hover"
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 3,
                  py: 2.5,
                  fontSize: 13,
                  lineHeight: '18px',
                }}
              >
                <VersionBadge version={version.version} live={version.live} />
                <span>
                  <Box component="span" sx={visuallyHidden}>
                    {t.publishing.versionN(version.version)} ·{' '}
                  </Box>
                  {version.live && (
                    <Box component="strong" sx={{ fontWeight: 600 }}>
                      {words.live} ·{' '}
                    </Box>
                  )}
                  {fmt.dateTime(new Date(version.publishedAt))} ·{' '}
                  {version.publishedBy}
                </span>
              </Link>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}

function ListSkeleton() {
  const t = useMessages();
  return (
    <Card role="status" aria-busy="true" aria-label={t.passport.list.loading}>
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
