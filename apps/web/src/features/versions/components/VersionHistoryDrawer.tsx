'use client';

import CloseOutlined from '@mui/icons-material/CloseOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { useId } from 'react';
import { StatusPill } from '@/components/feedback/StatusPill';
import type { Product } from '@/features/products/api';
import { useFormats, useMessages } from '@/i18n/I18nProvider';
import {
  type PassportVersionSummary,
  shortHash,
  useVersionHistory,
} from '../api';

interface VersionHistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  product: Pick<Product, 'id' | 'name' | 'updatedAt'>;
}

/**
 * The editor's Version history: the saved changes waiting to be published,
 * then every version, newest first, each to view or compare with the one
 * before it.
 */
export function VersionHistoryDrawer({
  open,
  onClose,
  product,
}: VersionHistoryDrawerProps) {
  const t = useMessages();
  const fmt = useFormats();
  const words = t.publishing.history;
  const titleId = useId();
  const history = useVersionHistory(product, { enabled: open });

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': titleId,
          sx: {
            width: 440,
            maxWidth: '100%',
            bgcolor: 'background.paper',
            borderLeft: 1,
            borderColor: 'divider',
            backgroundImage: 'none',
          },
        },
      }}
    >
      <Box
        sx={{
          p: 5,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 3,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Stack sx={{ gap: 1, minWidth: 0 }}>
          <Typography
            id={titleId}
            component="h2"
            sx={{ fontSize: 20, lineHeight: '28px', fontWeight: 600 }}
          >
            {t.publishing.versionHistory}
          </Typography>
          <Typography
            sx={{
              fontSize: 13,
              color: 'text.secondary',
              overflowWrap: 'anywhere',
            }}
          >
            {product.name}
          </Typography>
        </Stack>
        <IconButton
          aria-label={t.common.close}
          onClick={onClose}
          sx={{ width: 44, height: 44, flex: 'none' }}
        >
          <CloseOutlined />
        </IconButton>
      </Box>

      {history.isPending ? (
        <Stack
          role="status"
          aria-busy="true"
          aria-label={words.loading}
          sx={{ p: 5, gap: 5 }}
        >
          {[0, 1, 2].map((row) => (
            <Stack key={row} sx={{ gap: 2 }}>
              <Skeleton variant="rounded" width={160} height={20} />
              <Skeleton variant="rounded" width={220} height={14} />
              <Skeleton variant="rounded" width={140} height={12} />
            </Stack>
          ))}
        </Stack>
      ) : history.isError ? (
        <Box sx={{ p: 5 }}>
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
        </Box>
      ) : (
        <Box
          component="ol"
          aria-label={words.list}
          sx={{ m: 0, p: 0, listStyle: 'none', overflowY: 'auto' }}
        >
          {history.data.pendingChanges && (
            <Box component="li" sx={{ ...ROW, bgcolor: 'dpp.warnBg' }}>
              <Typography
                sx={{ fontSize: 15, fontWeight: 600, color: 'dpp.warnText' }}
              >
                {words.pending}
              </Typography>
              <Typography sx={{ fontSize: 13, color: 'dpp.warnBody' }}>
                {words.lastSaved(
                  fmt.savedAt(new Date(history.data.pendingChanges.savedAt)),
                  history.data.pendingChanges.savedBy,
                )}
              </Typography>
              <Box>
                <Button
                  component={NextLink}
                  href={`/products/${product.id}/compare`}
                  variant="outlined"
                  color="inherit"
                  size="small"
                >
                  {words.compareWithLive}
                </Button>
              </Box>
            </Box>
          )}
          {history.data.versions.map((version) => (
            <VersionRow
              key={version.version}
              productId={product.id}
              version={version}
            />
          ))}
          {history.data.versions.length === 0 && (
            <Box component="li" sx={ROW}>
              <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
                {words.none}
              </Typography>
            </Box>
          )}
        </Box>
      )}
    </Drawer>
  );
}

const ROW = {
  px: 5,
  py: 4,
  borderBottom: 1,
  borderColor: 'dpp.separator',
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
} as const;

function VersionRow({
  productId,
  version,
}: {
  productId: string;
  version: PassportVersionSummary;
}) {
  const t = useMessages();
  const fmt = useFormats();
  const words = t.publishing.history;
  const n = version.version;
  return (
    <Box component="li" sx={ROW}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
        <VersionBadge version={n} live={version.live} />
        <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600 }}>
          {t.publishing.versionN(n)}
        </Typography>
        {version.live && <StatusPill tone="neutral">{words.live}</StatusPill>}
      </Box>
      <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
        {fmt.dateTime(new Date(version.publishedAt))} · {version.publishedBy}
      </Typography>
      <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
        {t.common.contentHash}{' '}
        <Typography
          component="span"
          variant="mono"
          sx={{ fontSize: 12 }}
          title={version.contentHash}
        >
          {shortHash(version.contentHash)}
        </Typography>
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
        <Button
          component={NextLink}
          href={`/products/${productId}/versions/${n}`}
          variant="outlined"
          color="inherit"
          size="small"
          aria-label={words.viewLabel(n)}
        >
          {words.view}
        </Button>
        {n > 1 && (
          <Button
            component={NextLink}
            href={`/products/${productId}/compare?from=${n - 1}&to=${n}`}
            variant="outlined"
            color="inherit"
            size="small"
            aria-label={words.compareWithPreviousLabel(n)}
          >
            {words.compareWithPrevious}
          </Button>
        )}
      </Box>
    </Box>
  );
}

/** "v3" in a small mono tile: dark for the live version, grey otherwise. */
export function VersionBadge({
  version,
  live,
}: {
  version: number;
  live: boolean;
}) {
  return (
    <Typography
      component="span"
      variant="mono"
      aria-hidden
      sx={{
        minWidth: 32,
        height: 24,
        px: 1,
        borderRadius: '6px',
        bgcolor: live ? 'text.primary' : 'dpp.neutral',
        color: live ? 'background.paper' : 'dpp.textBody',
        fontSize: 12,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flex: 'none',
      }}
    >
      v{version}
    </Typography>
  );
}
