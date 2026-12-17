'use client';

import { useEffect } from 'react';
import { api } from '@/lib/api/client';

/**
 * The passports already counted in this browser session: a cookie, which every
 * tab shares (sessionStorage is one per tab). It has no expiry, so it ends with
 * the browser session, and only /passport pages see it.
 */
const VIEWED_COOKIE = 'viewed_passports';
/** The most recent passports it keeps: 30 ids stay near 1 KB. */
const VIEWED_MAX = 30;

/**
 * Counts a visit to a public passport, once per browser session. A visit from
 * a QR code was counted already, when /q forwarded here with ?src=qr: the
 * beacon only takes ?src off the address, so a reload or a shared link isn't
 * mistaken for another scan. Renders nothing.
 */
export function ViewBeacon({ publicId }: { publicId: string }) {
  useEffect(() => {
    const url = new URL(window.location.href);
    const fromQr = url.searchParams.get('src') === 'qr';
    if (fromQr) {
      url.searchParams.delete('src');
      window.history.replaceState(null, '', url);
    }

    const viewed = viewedPassports();
    if (viewed.includes(publicId)) return;
    remember([...viewed, publicId]);
    if (fromQr) return;
    // Counting is best effort: a visitor never sees it fail.
    api
      .POST('/passport/{publicId}/views', {
        params: { path: { publicId } },
        keepalive: true,
      })
      .catch(() => undefined);
  }, [publicId]);

  return null;
}

/** Cookies can be turned off: then nothing is remembered and every load counts. */
function viewedPassports(): string[] {
  try {
    const pair = document.cookie
      .split('; ')
      .find((cookie) => cookie.startsWith(`${VIEWED_COOKIE}=`));
    return pair ? pair.slice(VIEWED_COOKIE.length + 1).split('.') : [];
  } catch {
    return [];
  }
}

/** Public ids are UUIDs, so a dot can join them. */
function remember(ids: string[]): void {
  try {
    document.cookie = `${VIEWED_COOKIE}=${ids.slice(-VIEWED_MAX).join('.')}; Path=/passport; SameSite=Lax`;
  } catch {
    // Not stored: the next load counts again.
  }
}
