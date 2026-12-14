/** The session endpoints themselves: their 401 is an answer, not an expired token. */
const SESSION_PATHS = new Set([
  '/api/auth/login',
  '/api/auth/refresh',
  '/api/auth/logout',
]);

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
 * it refreshes the session once and repeats the request. Requests that fail
 * together share one refresh (the refresh token is single use, so two refreshes
 * at once would look like a stolen token to the API).
 */
export function createRefreshingFetch({
  send = (request) => fetch(request),
  refresh,
  onSessionEnded,
}: RefreshingFetchOptions): (request: Request) => Promise<Response> {
  let inFlight: Promise<boolean> | null = null;

  const refreshOnce = (): Promise<boolean> => {
    inFlight ??= refresh()
      .catch(() => false)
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
    if (await refreshOnce()) return send(repeat);
    onSessionEnded();
    return response;
  };
}
