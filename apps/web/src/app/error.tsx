'use client';

import CheckOutlined from '@mui/icons-material/CheckOutlined';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import RefreshOutlined from '@mui/icons-material/RefreshOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import { useEffect, useState } from 'react';
import { StandaloneHeader } from '@/components/layout/StandaloneHeader';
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
  useEffect(() => {
    console.error(error);
  }, [error]);

  const reference = referenceOf(error);

  return (
    <>
      <title>Something went wrong · DPP Studio</title>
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
            Something went wrong
          </Typography>
          <Typography
            variant="subtitle1"
            sx={{ color: 'text.secondary', maxWidth: 440 }}
          >
            We couldn’t load this page. Try again in a moment. If it keeps
            happening, send the reference below to your administrator.
          </Typography>
          {reference && <ReferencePill reference={reference} />}
          <Button
            color="inverse"
            startIcon={<RefreshOutlined />}
            onClick={() => retry()}
          >
            Try again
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
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(true);
    } catch {
      // No clipboard (an http page, or permission refused): the reference
      // stays on screen and can be selected by hand.
    }
  };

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
      }}
    >
      <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
        Reference
      </Typography>
      <Typography variant="mono" sx={{ px: 1.5, userSelect: 'all' }}>
        {reference}
      </Typography>
      <IconButton
        aria-label={copied ? 'Reference copied' : 'Copy reference'}
        onClick={copy}
      >
        {copied ? (
          <CheckOutlined sx={{ fontSize: 16 }} />
        ) : (
          <ContentCopyOutlined sx={{ fontSize: 16 }} />
        )}
      </IconButton>
      <Box role="status" sx={VISUALLY_HIDDEN}>
        {copied ? 'Reference copied' : ''}
      </Box>
    </Box>
  );
}

// px strings: in sx, a width or height of 1 means 100%.
const VISUALLY_HIDDEN = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const;
