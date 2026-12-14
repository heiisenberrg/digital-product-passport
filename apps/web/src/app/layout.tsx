import InitColorSchemeScript from '@mui/material/InitColorSchemeScript';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v16-appRouter';
import type { Metadata } from 'next';
import { AppProviders } from '@/components/providers/AppProviders';
import { plexMono, plexSans } from '@/theme/fonts';

export const metadata: Metadata = {
  title: { default: 'DPP Studio', template: '%s · DPP Studio' },
  description: 'Create, publish and track digital product passports.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    // The colour-scheme script sets a class on <html> before React hydrates,
    // so the attribute differs from the server render on purpose.
    <html
      lang="en"
      className={`${plexSans.variable} ${plexMono.variable}`}
      suppressHydrationWarning
    >
      <body>
        <InitColorSchemeScript attribute="class" defaultMode="system" />
        <AppRouterCacheProvider>
          <AppProviders>{children}</AppProviders>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
