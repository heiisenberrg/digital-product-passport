import 'server-only';
import { cache } from 'react';
import { serverEnv } from '@/lib/env';
import { type ProbeResult, probeHealth } from './health-probe';

/**
 * The web server's own check: straight to the API, no /api rewrite in between.
 * cache() makes it once per request, shared by the page's metadata and its body.
 */
export const probeFromServer = cache((): Promise<ProbeResult> =>
  probeHealth(`${serverEnv().API_INTERNAL_URL}/health`),
);
