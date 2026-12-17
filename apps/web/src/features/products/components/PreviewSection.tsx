'use client';

import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { type ReactNode, useState } from 'react';
import { useOrganization } from '@/features/organization/api';
import { PassportView } from '@/features/passports/components/PassportView';
import { useLocale, useMessages } from '@/i18n/I18nProvider';
import { withoutScheme } from '@/lib/format/url';
import { type Product, usePassportPreview } from '../api';

type Width = 'desktop' | 'mobile';

/**
 * The editor's Preview tab: the saved changes as the public passport would
 * show them, in a browser frame, at desktop width or a phone's 390px.
 */
export function PreviewSection({ product }: { product: Product }) {
  const t = useMessages();
  const locale = useLocale();
  const words = t.publishing.preview;
  const preview = usePassportPreview(product);
  const [width, setWidth] = useState<Width>('desktop');

  return (
    <Stack sx={{ gap: 4 }}>
      <Alert
        severity="info"
        icon={<VisibilityOutlined fontSize="inherit" />}
        sx={{ alignItems: 'center' }}
      >
        {words.notice}
      </Alert>
      <ToggleButtonGroup
        exclusive
        value={width}
        onChange={(_event, next: Width | null) => next && setWidth(next)}
        aria-label={words.width}
        sx={{
          alignSelf: 'flex-start',
          p: 1,
          gap: 1,
          bgcolor: 'dpp.neutral',
          borderRadius: '10px',
          '& .MuiToggleButton-root': {
            height: 40,
            px: '14px',
            border: 0,
            borderRadius: '8px !important',
            fontSize: 14,
            fontWeight: 500,
            textTransform: 'none',
            color: 'dpp.textBody',
          },
          // Two classes outrank MUI's own selected and hover backgrounds.
          '& .MuiToggleButton-root.Mui-selected, & .MuiToggleButton-root.Mui-selected:hover':
            {
              bgcolor: 'background.paper',
              color: 'text.primary',
              fontWeight: 600,
            },
        }}
      >
        <ToggleButton value="desktop">{words.desktop}</ToggleButton>
        <ToggleButton value="mobile">{words.mobile}</ToggleButton>
      </ToggleButtonGroup>

      <BrowserFrame url={<FrameUrl product={product} />}>
        <Box
          sx={
            width === 'mobile'
              ? {
                  width: 390,
                  maxWidth: '100%',
                  mx: 'auto',
                  minHeight: '100%',
                  borderInline: '1px solid',
                  borderColor: 'dpp.borderStrong',
                }
              : { minHeight: '100%' }
          }
        >
          {preview.data ? (
            <PassportView
              passport={preview.data}
              locale={locale}
              animate={false}
            />
          ) : preview.isError ? (
            <Alert
              severity="error"
              sx={{ m: 4 }}
              action={
                <Button
                  color="inherit"
                  size="small"
                  onClick={() => void preview.refetch()}
                >
                  {t.common.retry}
                </Button>
              }
            >
              {words.failed}
            </Alert>
          ) : (
            <Box
              role="status"
              aria-label={words.loading}
              sx={{ p: 6, display: 'flex', flexDirection: 'column', gap: 4 }}
            >
              <Skeleton variant="rounded" height={280} />
              <Skeleton variant="rounded" height={120} />
            </Box>
          )}
        </Box>
      </BrowserFrame>
    </Stack>
  );
}

/** "dpp.example.com/passport/7c9e…", or "(assigned when published)" before the first publish. */
function FrameUrl({ product }: { product: Product }) {
  const t = useMessages();
  const organization = useOrganization();
  if (product.passport) return <>{withoutScheme(product.passport.url)}</>;
  const base = organization.data
    ? withoutScheme(organization.data.publicBaseUrl)
    : '…';
  return <>{`${base}/passport/${t.publishing.preview.unassigned}`}</>;
}

/** The design's browser window: grey bar, three dots, the address, and a scrolling page. */
function BrowserFrame({
  url,
  children,
}: {
  url: ReactNode;
  children: ReactNode;
}) {
  const t = useMessages();
  const words = t.publishing.preview;
  return (
    <Box
      sx={{
        border: 1,
        borderColor: 'dpp.borderStrong',
        borderRadius: '12px',
        bgcolor: 'background.paper',
        overflow: 'hidden',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 3.5,
          p: '10px 14px',
          bgcolor: 'dpp.separator',
          borderBottom: 1,
          borderColor: 'dpp.borderStrong',
        }}
      >
        <Box aria-hidden sx={{ display: 'flex', gap: 1.5, flex: 'none' }}>
          {[0, 1, 2].map((dot) => (
            <Box
              key={dot}
              sx={{
                width: 10,
                height: 10,
                borderRadius: '5px',
                bgcolor: 'dpp.inputBorder',
              }}
            />
          ))}
        </Box>
        <Box
          role="note"
          aria-label={words.address}
          sx={{
            flex: 1,
            minWidth: 0,
            height: 30,
            px: 3,
            borderRadius: '6px',
            bgcolor: 'background.paper',
            display: 'flex',
            alignItems: 'center',
            fontFamily:
              'var(--font-mono), "IBM Plex Mono", ui-monospace, monospace',
            fontSize: 12,
            color: 'dpp.textBody',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {url}
        </Box>
      </Box>
      <Box
        // A scrolling region keyboard users can reach and scroll.
        tabIndex={0}
        role="region"
        aria-label={words.region}
        sx={{
          height: 1100,
          maxHeight: '80vh',
          overflowY: 'auto',
          bgcolor: 'background.default',
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
