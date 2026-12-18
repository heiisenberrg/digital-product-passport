'use client';

import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { useId } from 'react';
import { AppDialog } from '@/components/dialogs/AppDialog';
import { CopyButton } from '@/components/feedback/CopyButton';
import { useMessages } from '@/i18n/I18nProvider';
import { withoutScheme } from '@/lib/format/url';
import type { PassportBrief } from '../api';

/** A published product, as the QR dialog names it. */
export interface QrSubject {
  id: string;
  name: string;
  sku: string;
  passport: PassportBrief;
}

/** Where the browser gets a product's QR code: from the API, through /api. */
export function qrCodeSrc(
  productId: string,
  download?: { format: 'svg' | 'png' },
): string {
  const path = `/api/products/${productId}/qr`;
  return download ? `${path}?format=${download.format}&download=true` : path;
}

/**
 * A published product's QR code. Dark on white, in dark mode too: scanners
 * expect it. Greyed once withdrawn: it leads to "no longer available".
 */
export function QrCodeImage({
  productId,
  size,
  withdrawn = false,
}: {
  productId: string;
  size: number;
  withdrawn?: boolean;
}) {
  const t = useMessages();
  return (
    <Box
      component="img"
      src={qrCodeSrc(productId)}
      alt={t.publishing.qrDialog.alt}
      width={size}
      height={size}
      sx={{
        display: 'block',
        width: size,
        height: size,
        opacity: withdrawn ? 0.35 : 1,
      }}
    />
  );
}

/**
 * The QR code at a size to scan from the screen, the passport link with a copy
 * button, and the code as an SVG (scales for print) or a PNG to download. A
 * withdrawn passport's code is greyed, with a note in place of the downloads.
 */
export function QrCodeDialog({
  open,
  onClose,
  product,
}: {
  open: boolean;
  onClose: () => void;
  product: QrSubject;
}) {
  const t = useMessages();
  const words = t.publishing.qrDialog;
  const withdrawn = product.passport.status === 'WITHDRAWN';
  return (
    <AppDialog
      open={open}
      onClose={onClose}
      title={t.publishing.qrCode}
      subtitle={`${product.name} · ${product.sku}`}
      maxWidth={480}
      top={120}
      actions={
        withdrawn ? (
          <Button color="inverse" onClick={onClose}>
            {t.common.close}
          </Button>
        ) : (
          <>
            <Button
              variant="outlined"
              color="inherit"
              href={qrCodeSrc(product.id, { format: 'svg' })}
              download
              startIcon={<DownloadOutlined />}
            >
              {words.downloadSvg}
            </Button>
            <Button
              href={qrCodeSrc(product.id, { format: 'png' })}
              download
              startIcon={<DownloadOutlined />}
            >
              {words.downloadPng}
            </Button>
          </>
        )
      }
    >
      <Box
        sx={{
          p: '20px 24px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 5,
        }}
      >
        <Box
          sx={{
            p: '14px',
            border: 1,
            borderColor: 'divider',
            borderRadius: '12px',
            bgcolor: 'common.white',
          }}
        >
          <QrCodeImage
            productId={product.id}
            size={220}
            withdrawn={withdrawn}
          />
        </Box>
        {withdrawn && <WithdrawnNote />}
        <PassportLinkField url={product.passport.url} />
      </Box>
    </AppDialog>
  );
}

/** Under a withdrawn passport's greyed code: where the code leads now. */
export function WithdrawnNote() {
  const t = useMessages();
  return (
    <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
      {t.publishing.qrDialog.withdrawn}
    </Typography>
  );
}

/**
 * "Passport link": the public page's address, to open or copy. Wraps by
 * default; `singleLine` cuts it short with an ellipsis instead.
 */
export function PassportLinkField({
  url,
  singleLine = false,
}: {
  url: string;
  singleLine?: boolean;
}) {
  const t = useMessages();
  const words = t.publishing.qrDialog;
  const labelId = useId();
  return (
    <Box
      sx={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 1.5 }}
    >
      <Typography
        id={labelId}
        sx={{ fontSize: 13, fontWeight: 500, color: 'dpp.textBody' }}
      >
        {words.passportLink}
      </Typography>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          minHeight: 44,
          pl: 3,
          pr: 1,
          border: 1,
          borderColor: 'dpp.inputBorder',
          borderRadius: '8px',
          bgcolor: 'dpp.surfaceMuted',
        }}
      >
        <Link
          aria-describedby={labelId}
          href={url}
          target="_blank"
          rel="noopener"
          variant="mono"
          color="inherit"
          sx={{
            flex: 1,
            minWidth: 0,
            py: 2,
            fontSize: 12,
            ...(singleLine
              ? {
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }
              : { wordBreak: 'break-all' }),
          }}
        >
          {withoutScheme(url)}
        </Link>
        <CopyButton value={url} label={words.copyPassportLink} />
      </Box>
    </Box>
  );
}
