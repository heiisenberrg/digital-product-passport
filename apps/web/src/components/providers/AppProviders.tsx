'use client';

import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import type { ReactNode } from 'react';
import { ToastProvider } from '@/components/feedback/Toaster';
import { I18nProvider, useLocale } from '@/i18n/I18nProvider';
import { italianTheme, theme } from '@/theme/theme';
import { QueryProvider } from './QueryProvider';

/**
 * Everything every page needs on the client: the language (English unless
 * Italian was chosen), the MUI theme (light/dark, following the user's saved
 * choice or the system setting), the TanStack Query cache and toasts.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <ThemedProviders>{children}</ThemedProviders>
    </I18nProvider>
  );
}

/** Inside I18nProvider, so MUI's own words (pagination, "Close") follow the language. */
function ThemedProviders({ children }: { children: ReactNode }) {
  const locale = useLocale();
  return (
    <ThemeProvider
      theme={locale === 'it' ? italianTheme : theme}
      defaultMode="system"
    >
      <CssBaseline enableColorScheme />
      <QueryProvider>
        <ToastProvider>{children}</ToastProvider>
      </QueryProvider>
    </ThemeProvider>
  );
}
