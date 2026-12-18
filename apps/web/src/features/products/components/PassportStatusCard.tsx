'use client';

import CheckOutlined from '@mui/icons-material/CheckOutlined';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import { useEffect, useId, useState } from 'react';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { StatusPill } from '@/components/feedback/StatusPill';
import { useFormats, useMessages } from '@/i18n/I18nProvider';
import type { PassportBrief, Product } from '../api';
import { QrCodeDialog, QrCodeImage } from './QrCodeDialog';

/**
 * The rail's "Product passport" card. Before the first publish: a placeholder
 * where the QR code will be, and what publishing will create. After it: the
 * QR code, the version, when it was first published, and the passport ID
 * with its link. Once unpublished: the code greyed, when it was unpublished,
 * the last version, the passport ID it keeps, and what publishing again does.
 */
export function PassportStatusCard({ product }: { product?: Product }) {
  const t = useMessages();
  const titleId = useId();
  const passport = product?.passport ?? null;
  return (
    <Card
      component="section"
      aria-labelledby={titleId}
      sx={{ p: 5, display: 'flex', flexDirection: 'column', gap: 3.5 }}
    >
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 2,
        }}
      >
        <Typography
          id={titleId}
          component="h2"
          sx={{ fontSize: 15, fontWeight: 600, lineHeight: '22px' }}
        >
          {t.publishing.statusCard.title}
        </Typography>
        {passport?.status === 'ACTIVE' && (
          <StatusPill tone="neutral">
            {t.publishing.statusCard.active}
          </StatusPill>
        )}
      </Box>
      {product && passport?.status === 'WITHDRAWN' ? (
        <Withdrawn product={product} passport={passport} />
      ) : product && passport ? (
        <Published product={product} passport={passport} />
      ) : (
        <NotPublished created={Boolean(product)} />
      )}
    </Card>
  );
}

function Published({
  product,
  passport,
}: {
  product: Product;
  passport: PassportBrief;
}) {
  const t = useMessages();
  const fmt = useFormats();
  const words = t.publishing.statusCard;
  const [qr, setQr] = useState({ key: 0, open: false });
  const showQr = () =>
    setQr((current) => ({ key: current.key + 1, open: true }));
  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <ButtonBase
          aria-label={words.showQr}
          onClick={showQr}
          sx={{
            flex: 'none',
            p: '6px',
            border: 1,
            borderColor: 'divider',
            borderRadius: '8px',
            bgcolor: 'common.white',
          }}
        >
          <QrCodeImage productId={product.id} size={104} />
        </ButtonBase>
        {/* Label over value: beside the QR code, a 300px rail leaves too
            little room for two columns. */}
        <Box
          component="dl"
          sx={{
            m: 0,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 2.5,
            fontSize: 13,
            '& dt': { fontSize: 12, color: 'text.secondary' },
            '& dd': { m: 0, mt: '2px' },
          }}
        >
          <div>
            <dt>{t.common.version}</dt>
            <Box component="dd" sx={{ fontWeight: 600 }}>
              v{passport.version}
            </Box>
          </div>
          <div>
            <dt>{words.firstPublished}</dt>
            <dd>{fmt.shortDate(new Date(passport.firstPublishedAt))}</dd>
          </div>
          <div>
            <dt>{t.common.views}</dt>
            <Typography
              component="dd"
              variant="mono"
              sx={{ fontSize: 13, mt: '2px' }}
            >
              {fmt.number(product.views)}
            </Typography>
          </div>
        </Box>
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
          {t.publishing.passportId}
        </Typography>
        <Typography
          variant="mono"
          sx={{ fontSize: 12, wordBreak: 'break-all' }}
        >
          {passport.publicId}
        </Typography>
      </Box>
      <Box sx={{ display: 'flex', gap: 2 }}>
        <Button
          variant="outlined"
          color="inherit"
          onClick={showQr}
          startIcon={<DownloadOutlined />}
          sx={{ flex: 1, height: 40, fontSize: 13 }}
        >
          {t.publishing.downloadQr}
        </Button>
        <CopyLinkButton url={passport.url} />
      </Box>
      {qr.key > 0 && (
        <QrCodeDialog
          key={qr.key}
          open={qr.open}
          onClose={() => setQr((current) => ({ ...current, open: false }))}
          product={{ ...product, passport }}
        />
      )}
    </>
  );
}

function Withdrawn({
  product,
  passport,
}: {
  product: Product;
  passport: PassportBrief;
}) {
  const t = useMessages();
  const fmt = useFormats();
  const words = t.publishing.statusCard;
  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        {/* Greyed: the code now leads to "no longer available". */}
        <Box
          sx={{
            flex: 'none',
            p: '6px',
            border: 1,
            borderColor: 'divider',
            borderRadius: '8px',
            bgcolor: 'common.white',
            opacity: 0.55,
          }}
        >
          <QrCodeImage productId={product.id} size={104} />
        </Box>
        <Box
          component="dl"
          sx={{
            m: 0,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 2.5,
            fontSize: 13,
            '& dt': { fontSize: 12, color: 'text.secondary' },
            '& dd': { m: 0, mt: '2px' },
          }}
        >
          <div>
            <dt>{words.status}</dt>
            <dd>
              <StatusPill tone="withdrawn">
                {t.common.status.withdrawn}
              </StatusPill>
            </dd>
          </div>
          {passport.withdrawnAt && (
            <div>
              <dt>{words.unpublished}</dt>
              <dd>{fmt.shortDate(new Date(passport.withdrawnAt))}</dd>
            </div>
          )}
          <div>
            <dt>{words.lastVersion}</dt>
            <dd>v{passport.version}</dd>
          </div>
        </Box>
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
          {words.passportIdKept}
        </Typography>
        <Typography
          variant="mono"
          sx={{ fontSize: 12, wordBreak: 'break-all' }}
        >
          {passport.publicId}
        </Typography>
      </Box>
      <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
        {words.publishAgain(passport.version + 1)}
      </Typography>
    </>
  );
}

/** "Copy link", then "Link copied" for two seconds. */
function CopyLinkButton({ url }: { url: string }) {
  const t = useMessages();
  const words = t.publishing.statusCard;
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // No clipboard (an http page, or permission refused): the header's
      // Open passport button still leads there.
    }
  };

  return (
    <>
      <Button
        variant="outlined"
        color="inherit"
        onClick={copy}
        startIcon={copied ? <CheckOutlined /> : <LinkOutlined />}
        sx={{ flex: 1, height: 40, fontSize: 13 }}
      >
        {copied ? words.linkCopied : words.copyLink}
      </Button>
      <Box component="span" role="status" sx={visuallyHidden}>
        {copied ? words.passportLinkCopied : ''}
      </Box>
    </>
  );
}

function NotPublished({ created }: { created: boolean }) {
  const t = useMessages();
  const words = t.publishing.statusCard;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 4 }}>
      <Box
        sx={{
          width: 104,
          height: 104,
          flex: 'none',
          p: 2,
          border: '1px dashed',
          borderColor: 'dpp.inputBorder',
          borderRadius: '8px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          fontSize: 11,
          lineHeight: '15px',
          color: 'text.secondary',
        }}
      >
        {t.publishing.qrCode}
        <br />
        {words.createdOnFirstPublish}
      </Box>
      {/* Label over value: beside the 104px placeholder, a 300px rail leaves
          too little room for the design's two columns. */}
      <Box
        component="dl"
        sx={{
          m: 0,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 2.5,
          fontSize: 13,
          '& dt': { fontSize: 12, color: 'text.secondary' },
          '& dd': { m: 0, mt: '2px' },
        }}
      >
        <div>
          <dt>{words.status}</dt>
          <dd>{created ? words.neverPublished : words.notCreated}</dd>
        </div>
        <div>
          <dt>{t.publishing.passportId}</dt>
          <dd>{words.createdOnFirstPublish}</dd>
        </div>
      </Box>
    </Box>
  );
}
