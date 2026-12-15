'use client';

import { useEffect } from 'react';
import { api } from '@/lib/api/client';

/** sessionStorage key of a passport already counted in this browser session. */
const countedKey = (publicId: string) => `dpp:viewed:${publicId}`;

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

    const key = countedKey(publicId);
    if (sessionValue(key)) return;
    remember(key);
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

/** Storage can be turned off (some private modes): then every load counts. */
function sessionValue(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function remember(key: string): void {
  try {
    window.sessionStorage.setItem(key, '1');
  } catch {
    // Not stored: the next load counts again.
  }
}
