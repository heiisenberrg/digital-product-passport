/** The session endpoints themselves: their 401 is an answer, not an expired token. */
const SESSION_PATHS = new Set([
  '/api/auth/login',
  '/api/auth/first-password',
  '/api/auth/refresh',
  '/api/auth/logout',
]);

/** The Web Lock a tab holds while it refreshes the session. */
const REFRESH_LOCK = 'dpp-refresh';

/** This tab refreshed (or failed to), or it waited while another tab did. */
type Renewal = 'refreshed' | 'failed' | 'waited';

export interface RefreshingFetchOptions {
  /** Sends a request. Defaults to the global fetch. */
  send?: (request: Request) => Promise<Response>;
  /** Trades the refresh cookie for a new token pair: `true` when it worked. */
  refresh: () => Promise<boolean>;
  /** Called when the refresh fails too: the session is over. */
  onSessionEnded: () => void;
}

/**
 * A fetch for the API client that survives the 15-minute access token: on a 401
 * it refreshes the session once and repeats the request.
 *
 * The refresh token is single use: the API takes a second refresh with the same
 * token for a stolen one and ends the session (it forgives one only for a lost
 * answer: within 30 seconds, while the successor is unused). So requests of one
 * tab that fail together share one refresh, and tabs, which share the cookies,
 * refresh one at a time (a Web Lock). A tab that had to wait tries its request
 * again first, with the cookies the other tab's refresh set, and refreshes only
 * if that still gets a 401. Without Web Locks (an older browser, or a page not
 * served over HTTPS) tabs don't wait for each other.
 */
export function createRefreshingFetch({
  send = (request) => fetch(request),
  refresh,
  onSessionEnded,
}: RefreshingFetchOptions): (request: Request) => Promise<Response> {
  let inFlight: Promise<Renewal> | null = null;

  const renew = async (): Promise<Renewal> => {
    const locks = globalThis.navigator?.locks;
    if (!locks) return (await refresh()) ? 'refreshed' : 'failed';
    // Free: this tab refreshes, and holds the lock until the new cookies are set.
    const renewal = await locks.request(
      REFRESH_LOCK,
      { ifAvailable: true },
      async (lock) => lock && ((await refresh()) ? 'refreshed' : 'failed'),
    );
    if (renewal) return renewal;
    // Taken: another tab is refreshing. Wait until it is done.
    await locks.request(REFRESH_LOCK, () => undefined);
    return 'waited';
  };

  const renewOnce = (): Promise<Renewal> => {
    inFlight ??= renew()
      .catch(() => 'failed' as const)
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  };

  return async (request) => {
    // A body can be read once: keep a copy for the repeat.
    const repeat = request.clone();
    const response = await send(request);
    if (
      response.status !== 401 ||
      SESSION_PATHS.has(new URL(request.url).pathname)
    ) {
      return response;
    }
    let renewal = await renewOnce();
    if (renewal === 'waited') {
      // The other tab's new cookies are this tab's too.
      const again = await send(repeat.clone());
      if (again.status !== 401) return again;
      renewal = await renewOnce();
    }
    if (renewal === 'failed') {
      onSessionEnded();
      return response;
    }
    return send(repeat);
  };
}
