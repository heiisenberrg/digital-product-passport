import { IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google';

/**
 * The design's typefaces, self-hosted by Next.js at build time (no request to
 * Google from the user's browser). Exposed as CSS variables the theme reads.
 */
export const plexSans = IBM_Plex_Sans({
  weight: ['400', '500', '600', '700'],
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

export const plexMono = IBM_Plex_Mono({
  weight: ['400', '500'],
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});
