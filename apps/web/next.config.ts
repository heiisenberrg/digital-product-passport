import type { NextConfig } from 'next';

/**
 * Where the Next.js server forwards `/api/*`. Read when the config loads (at
 * `next dev` / `next build`), so in Docker it is passed as a build argument.
 */
const apiInternalUrl = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Don't advertise the framework in every response.
  poweredByHeader: false,

  /**
   * The browser only ever talks to this app's own origin. `/api/products` is
   * forwarded to `${API_INTERNAL_URL}/products` (the prefix is stripped: the API's
   * paths are the brief's exact paths). One origin means the auth cookies are
   * first-party and no CORS setup is needed.
   *
   * `/q/{publicId}` is the address in the QR codes: the API answers it with a
   * redirect to the passport page (and, later, counts the scan).
   */
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${apiInternalUrl}/:path*` },
      { source: '/q/:publicId', destination: `${apiInternalUrl}/q/:publicId` },
    ];
  },
};

export default nextConfig;
