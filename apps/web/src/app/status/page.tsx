import Box from '@mui/material/Box';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { StandaloneHeader } from '@/components/layout/StandaloneHeader';
import { StatusBoard } from '@/features/status/components/StatusBoard';
import { StatusSkeleton } from '@/features/status/components/StatusSkeleton';
import { overallState, STATUS_TITLE } from '@/features/status/health-probe';
import { probeFromServer } from '@/features/status/server-probe';

/** The title says what is down, so a pinned tab shows it at a glance. */
export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const server = await probeFromServer();
  return { title: STATUS_TITLE[overallState([server])] };
}

/**
 * GET /status: can the web app reach the API, and can the API reach the database?
 * Checked twice: by the web server directly, and by the browser through /api.
 * Public, like a status page should be: it shows up/down only, nothing private.
 */
export default function StatusPage() {
  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <StandaloneHeader />
      <Suspense fallback={<StatusSkeleton />}>
        <ServerCheckedStatus />
      </Suspense>
    </Box>
  );
}

/** Runs on every request (never cached): a status page must show the present. */
async function ServerCheckedStatus() {
  await connection();
  const server = await probeFromServer();
  return <StatusBoard server={server} />;
}
