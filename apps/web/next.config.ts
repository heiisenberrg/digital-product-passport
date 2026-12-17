import { join } from 'node:path';
import type { NextConfig } from 'next';

/**
 * Where the Next.js server forwards `/api/*`. Read when the config loads (at
 * `next dev` / `next build`), so in Docker it is passed as a build argument.
 */
const apiInternalUrl = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';

/**
 * Sent with every page (the API's own answers under /api and /q carry
 * helmet's). No other site may show a page in a frame, so no one can lay a
 * fake form over a real passport; nothing is sniffed into another type; other
 * sites see only this origin as the referrer. Not a script policy: one strict
 * enough to matter needs a nonce per response, which would make every page
 * dynamic.
 */
const SECURITY_HEADERS = [
  {
    key: 'Content-Security-Policy',
    value:
      "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()',
  },
];

const nextConfig: NextConfig = {
  /**
   * The Docker image (apps/web/Dockerfile) sets NEXT_OUTPUT=standalone: the build then
   * writes a self-contained server.js with only the files it needs. Left off otherwise,
   * so `next start` keeps working on your machine.
   */
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
  // The workspace root: the standalone build traces dependencies from there (pnpm
  // keeps them in the root node_modules).
  outputFileTracingRoot: join(__dirname, '../..'),
  // The passport PDF reads its fonts from disk (render-passport-pdf.tsx).
  outputFileTracingIncludes: {
    '/passport/[publicId]/pdf': ['./src/features/passports/pdf/fonts/*'],
  },
  cacheComponents: true,
  partialPrefetching: true,
  // Don't advertise the framework in every response.
  poweredByHeader: false,

  /**
   * The security headers on every page (`/api` and `/q` carry the API's own).
   * On the passport pages, Accept-CH asks Chromium for the platform version:
   * the page's view beacon then carries it, and the API tells Windows 11 from
   * Windows 10 by it.
   */
  async headers() {
    return [
      { source: '/:path((?!api/|q/).*)', headers: SECURITY_HEADERS },
      {
        source: '/passport/:path*',
        headers: [{ key: 'Accept-CH', value: 'Sec-CH-UA-Platform-Version' }],
      },
    ];
  },

  /**
   * The browser only ever talks to this app's own origin. `/api/products` is
   * forwarded to `${API_INTERNAL_URL}/products` (the prefix is stripped: the API's
   * paths are the brief's exact paths). One origin means the auth cookies are
   * first-party and no CORS setup is needed.
   *
   * `/q/{publicId}` is the address in the QR codes: the API counts the scan
   * and answers with a redirect to the passport page.
   */
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${apiInternalUrl}/:path*` },
      { source: '/q/:publicId', destination: `${apiInternalUrl}/q/:publicId` },
    ];
  },
};

export default nextConfig;
