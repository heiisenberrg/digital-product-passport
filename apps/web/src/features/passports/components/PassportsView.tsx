'use client';

import ContactPageOutlined from '@mui/icons-material/ContactPageOutlined';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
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
import { useId, useRef, useState } from 'react';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { CopyButton } from '@/components/feedback/CopyButton';
import { EmptyState } from '@/components/feedback/EmptyState';
import { StatusPill } from '@/components/feedback/StatusPill';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  PassportLinkField,
  QrCodeDialog,
  QrCodeImage,
  qrCodeSrc,
  type QrSubject,
} from '@/features/products/components/QrCodeDialog';
import { ApiError } from '@/lib/api/client';
import { formatShortDate } from '@/lib/format/date';
import { countOf } from '@/lib/format/number';
import { type PassportListItem, usePassports } from '../api';

/**
 * The Passports page: every passport the organization has published, with
 * withdrawn ones (and why), and the selected one's QR code and link beside
 * the table. The first passport is selected until another is chosen.
 */
export function PassportsView() {
  const passports = usePassports();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showingQr, setShowingQr] = useState<{
    key: number;
    open: boolean;
    subject: QrSubject;
  } | null>(null);
  const opened = useRef(0);
  const panelId = useId();

  const all = passports.data ?? [];
  const active = all.filter((item) => item.status === 'ACTIVE').length;
  const selected =
    all.find((item) => item.publicId === selectedId) ?? all[0] ?? null;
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
          passports.data ? (
            all.length === 0 ? (
              '0 passports'
            ) : (
              `${countOf(all.length, 'passport')} · ${active} active · ${all.length - active} withdrawn`
            )
          ) : (
            <Skeleton width={280} />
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
      ) : passports.isPending ? (
        <ListSkeleton />
      ) : !selected ? (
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
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-start',
            gap: 5,
          }}
        >
          <Card
            sx={{
              flex: '999 1 640px',
              minWidth: 0,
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
                  <TableCell sx={{ width: '13%' }}>Passport ID</TableCell>
                  <TableCell sx={{ width: '14%' }}>Status</TableCell>
                  <TableCell sx={{ width: '7%' }}>Version</TableCell>
                  <TableCell sx={{ width: '11%' }}>First published</TableCell>
                  <TableCell sx={{ width: '11%' }}>Last published</TableCell>
                  <TableCell align="right" sx={{ width: '7%' }}>
                    Views
                  </TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {all.map((item) => (
                  <PassportRow
                    key={item.publicId}
                    item={item}
                    selected={item.publicId === selected.publicId}
                    panelId={panelId}
                    onSelect={() => setSelectedId(item.publicId)}
                    onShowQr={() => showQr(item)}
                  />
                ))}
              </TableBody>
            </Table>
          </Card>
          <SelectedPassport id={panelId} item={selected} />
        </Box>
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
    </Stack>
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
  selected,
  panelId,
  onSelect,
  onShowQr,
}: {
  item: PassportListItem;
  selected: boolean;
  panelId: string;
  onSelect: () => void;
  onShowQr: () => void;
}) {
  const { name, sku } = item.product;
  const withdrawn = item.status === 'WITHDRAWN';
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
              {name}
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
              {sku}
            </Typography>
          </ButtonBase>
        </Box>
      </TableCell>
      <TableCell>
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
          <Typography variant="mono">{item.publicId.slice(0, 8)}</Typography>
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
        <Typography variant="mono" sx={{ color: 'text.secondary' }}>
          <span aria-hidden>—</span>
          <Box component="span" sx={visuallyHidden}>
            No views yet
          </Box>
        </Typography>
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
        </Box>
      </TableCell>
    </TableRow>
  );
}

/** Beside the table: the selected passport's code, link and downloads. */
function SelectedPassport({
  id,
  item,
}: {
  id: string;
  item: PassportListItem;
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
