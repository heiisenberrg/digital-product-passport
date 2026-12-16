'use client';

import RefreshOutlined from '@mui/icons-material/RefreshOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useTransition } from 'react';
import {
  type OverallState,
  overallState,
  type ProbeResult,
  probeHealth,
  STATUS_TITLE,
} from '../health-probe';
import { CheckCard } from './CheckCard';

const BANNER_TEXT: Record<OverallState, string> = {
  up: 'All systems up',
  'cache-down': 'Cache down · pages come from the database',
  'db-down': 'Database down',
  'api-down': 'API unreachable',
};

const ERROR_TONE = {
  bgcolor: 'dpp.errorTint',
  borderColor: 'dpp.errorBorder',
  color: 'dpp.errorStrong',
};

const BANNER_TONE: Record<OverallState, object> = {
  up: {
    bgcolor: 'background.paper',
    borderColor: 'divider',
    color: 'text.primary',
  },
  // Still working, a little slower: a warning, not an outage.
  'cache-down': {
    bgcolor: 'dpp.warnBg',
    borderColor: 'dpp.draftBg',
    color: 'dpp.warnText',
  },
  'db-down': ERROR_TONE,
  'api-down': ERROR_TONE,
};

/** 24-hour "10:41:07" in the viewer's own time zone. */
function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-GB', { hour12: false });
}

/**
 * The System status page body. The server check arrives as a prop (run while the
 * page rendered); the browser check runs here, through this app's /api rewrite.
 * Refresh re-runs both: the server one by re-rendering the page.
 */
export function StatusBoard({ server }: { server: ProbeResult }) {
  const router = useRouter();
  const [rerendering, startRerender] = useTransition();
  // probeHealth never throws (a failure is a result), so no retries; gcTime 0 so
  // coming back to the page checks again instead of showing an old answer.
  const browserCheck = useQuery({
    queryKey: ['status', 'browser-probe'],
    queryFn: () => probeHealth('/api/health'),
    staleTime: 0,
    gcTime: 0,
  });
  const browser = browserCheck.data ?? null;

  const state = overallState([server, browser]);
  const checkedAt = browser?.checkedAt ?? server.checkedAt;

  // The server-rendered title (generateMetadata) reflects the server check only.
  // Re-apply after every browser check, which also lands after any router.refresh()
  // has put the metadata title back, so a browser-only failure still shows.
  const title = STATUS_TITLE[state];
  useEffect(() => {
    document.title = `${title} · DPP Studio`;
  }, [title, browser]);

  const refresh = () => {
    startRerender(() => router.refresh());
    void browserCheck.refetch();
  };
  const busy = rerendering || browserCheck.isFetching;

  return (
    <Box
      component="main"
      sx={{
        maxWidth: 760,
        mx: 'auto',
        px: 6,
        pt: 10,
        pb: 14,
        display: 'flex',
        flexDirection: 'column',
        gap: 5,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 4,
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography variant="h1">System status</Typography>
          <Typography color="text.secondary">
            Checked at{' '}
            <Typography
              component="span"
              variant="mono"
              suppressHydrationWarning
            >
              {formatTime(checkedAt)}
            </Typography>
          </Typography>
        </Box>
        <Button
          variant="outlined"
          color="inherit"
          startIcon={<RefreshOutlined />}
          onClick={refresh}
          loading={busy}
          loadingPosition="start"
        >
          Refresh
        </Button>
      </Box>

      <Box
        role="status"
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 2.5,
          px: 4,
          py: 3.5,
          borderRadius: 2.5,
          border: 1,
          fontSize: 15,
          ...BANNER_TONE[state],
        }}
      >
        <Box
          aria-hidden
          sx={{
            width: 10,
            height: 10,
            borderRadius: 5,
            bgcolor: 'currentColor',
            flexShrink: 0,
          }}
        />
        <Box component="strong" sx={{ fontWeight: 600 }}>
          {BANNER_TEXT[state]}
        </Box>
      </Box>

      <CheckCard
        title="From the server"
        description="The web server calls the API directly."
        result={server}
      />
      <CheckCard
        title="From your browser"
        description="Your browser calls the API through the web app’s /api address."
        result={browser}
      />
    </Box>
  );
}
