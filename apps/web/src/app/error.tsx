'use client';

import RefreshOutlined from '@mui/icons-material/RefreshOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import { useEffect } from 'react';
import { CopyButton } from '@/components/feedback/CopyButton';
import { StandaloneHeader } from '@/components/layout/StandaloneHeader';
import { useMessages } from '@/i18n/I18nProvider';
import { ApiError } from '@/lib/api/error';

/**
 * "Something went wrong": any page that failed to render, shown on its own
 * without the sidebar. The reference lets an administrator find the failure in
 * the logs: the API's request id, or Next's digest for a server-side error.
 */
export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const t = useMessages();
  useEffect(() => {
    console.error(error);
  }, [error]);

  const reference = referenceOf(error);

  return (
    <>
      <title>{`${t.shell.errorPage.title} · DPP Studio`}</title>
      <StandaloneHeader maxWidth={640} />
      <Box
        component="main"
        sx={{ maxWidth: 640, mx: 'auto', px: 6, pt: 10, pb: 14 }}
      >
        <Card
          component="section"
          aria-labelledby="error-title"
          sx={{
            mt: 10,
            px: 6,
            py: 12,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 3.5,
            textAlign: 'center',
          }}
        >
          <Typography
            id="error-title"
            variant="h1"
            sx={{ fontSize: 26, lineHeight: '34px' }}
          >
            {t.shell.errorPage.title}
          </Typography>
          <Typography
            variant="subtitle1"
            sx={{ color: 'text.secondary', maxWidth: 440 }}
          >
            {t.shell.errorPage.body}
          </Typography>
          {reference && <ReferencePill reference={reference} />}
          <Button
            color="inverse"
            startIcon={<RefreshOutlined />}
            onClick={() => retry()}
          >
            {t.common.retry}
          </Button>
        </Card>
      </Box>
    </>
  );
}

function referenceOf(error: unknown): string | undefined {
  if (error instanceof ApiError && error.body.requestId) {
    return error.body.requestId;
  }
  if (typeof error === 'object' && error !== null && 'digest' in error) {
    const { digest } = error as { digest?: unknown };
    if (typeof digest === 'string' && digest) return digest;
  }
  return undefined;
}

function ReferencePill({ reference }: { reference: string }) {
  const t = useMessages();
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        py: 1,
        pl: 3,
        pr: 1,
        borderRadius: '8px',
        border: 1,
        borderColor: 'divider',
        bgcolor: 'dpp.surfaceMuted',
        color: 'text.secondary',
      }}
    >
      <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
        {t.shell.reference.label}
      </Typography>
      <Typography
        variant="mono"
        sx={{ px: 1.5, color: 'text.primary', userSelect: 'all' }}
      >
        {reference}
      </Typography>
      <CopyButton value={reference} label={t.shell.reference.copy} />
    </Box>
  );
}
