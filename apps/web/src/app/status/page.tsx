import Box from '@mui/material/Box';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { StandaloneHeader } from '@/components/layout/StandaloneHeader';
import { StatusBoard } from '@/features/status/components/StatusBoard';
import { overallState, STATUS_TITLE } from '@/features/status/health-probe';
import { probeFromServer } from '@/features/status/server-probe';

/** The title says what is down, so a pinned tab shows it at a glance. */
export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const server = await probeFromServer();
  return { title: STATUS_TITLE[overallState([server])] };
}

/**
 * Rendered whole before anything is sent, like the public passport: a part
 * that streams in later arrives hidden, and only a script puts it in place.
 * With scripts off the server's check still shows (the browser's can't run).
 * The cost: no skeleton while the server checks.
 */
export const instant = false;

/**
 * GET /status: can the web app reach the API, and can the API reach the database?
 * Checked twice: by the web server directly, and by the browser through /api.
 * Public, like a status page should be: it shows up/down only, nothing private.
 * Runs on every request (never cached): a status page must show the present.
 */
export default async function StatusPage() {
  await connection();
  const server = await probeFromServer();
  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <StandaloneHeader />
      <StatusBoard server={server} />
    </Box>
  );
}
