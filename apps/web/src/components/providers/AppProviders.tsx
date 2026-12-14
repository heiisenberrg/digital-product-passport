'use client';

import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import type { ReactNode } from 'react';
import { ToastProvider } from '@/components/feedback/Toaster';
import { theme } from '@/theme/theme';
import { QueryProvider } from './QueryProvider';

/**
 * Everything every page needs on the client: the MUI theme (light/dark, following
 * the user's saved choice or the system setting), the TanStack Query cache and toasts.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider theme={theme} defaultMode="system">
      <CssBaseline enableColorScheme />
      <QueryProvider>
        <ToastProvider>{children}</ToastProvider>
      </QueryProvider>
    </ThemeProvider>
  );
}
