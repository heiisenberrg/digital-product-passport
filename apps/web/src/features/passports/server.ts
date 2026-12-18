import 'server-only';
import { headers } from 'next/headers';
import { cache } from 'react';
import { ApiError } from '@/lib/api/error';
import type { components } from '@/lib/api/schema';
import { serverApi } from '@/lib/api/server-client';
import type { PublicPassport } from './components/PassportView';

export type WithdrawnPassport =
  components['schemas']['WithdrawnPassportError']['passport'];

/** What a passport link leads to. */
export type PassportLookup =
  | { kind: 'found'; passport: PublicPassport }
  | { kind: 'withdrawn'; withdrawn: WithdrawnPassport }
  | { kind: 'not-found' };

/**
 * GET /passport/{publicId}, straight to the API. cache() makes it one request
 * per page view, shared by the page's metadata and its body. It carries the
 * visitor's X-Forwarded-For (instrumentation.ts added their address), so the
 * API counts it against them, not against this server (its per-visitor limit).
 */
export const lookUpPassport = cache(
  async (publicId: string): Promise<PassportLookup> => {
    const forwardedFor = (await headers()).get('x-forwarded-for');
    const { data, error, response } = await serverApi().GET(
      '/passport/{publicId}',
      {
        params: { path: { publicId } },
        headers: forwardedFor ? { 'X-Forwarded-For': forwardedFor } : undefined,
      },
    );
    if (data) return { kind: 'found', passport: data };
    if (response.status === 410 && error && 'passport' in error) {
      return { kind: 'withdrawn', withdrawn: error.passport };
    }
    // A malformed id (400) is, to the person holding the link, the same dead link.
    if (response.status === 404 || response.status === 400) {
      return { kind: 'not-found' };
    }
    throw new ApiError(error);
  },
);
