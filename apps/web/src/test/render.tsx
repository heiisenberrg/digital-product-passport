import { ThemeProvider } from '@mui/material/styles';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement, ReactNode } from 'react';
import { ToastProvider } from '@/components/feedback/Toaster';
import { I18nProvider } from '@/i18n/I18nProvider';
import type { Locale } from '@/i18n/locale';
import { italianTheme, theme } from '@/theme/theme';

/**
 * Renders a component inside the app's providers (AppProviders) in light
 * mode and in `locale` (English unless given), with a fresh query client
 * that never retries, so a failed call shows its error at once. Returns
 * Testing Library's queries and a user.
 */
export function renderWithProviders(
  ui: ReactElement,
  { locale = 'en' }: { locale?: Locale } = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  // A wrapper rather than a wrapped element: `rerender` keeps the providers.
  function Providers({ children }: { children: ReactNode }) {
    return (
      <I18nProvider initialLocale={locale}>
        <ThemeProvider
          theme={locale === 'it' ? italianTheme : theme}
          defaultMode="light"
        >
          <QueryClientProvider client={queryClient}>
            <ToastProvider>{children}</ToastProvider>
          </QueryClientProvider>
        </ThemeProvider>
      </I18nProvider>
    );
  }
  return {
    user: userEvent.setup(),
    queryClient,
    ...render(ui, { wrapper: Providers }),
  };
}

/** A JSON answer as the API sends it, for a stubbed `fetch`. */
export function jsonResponse(
  status: number,
  body: unknown,
  contentType = status >= 400 ? 'application/problem+json' : 'application/json',
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': contentType },
  });
}
