import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/AppShell';

/**
 * Every signed-in page: sidebar, page area. proxy.ts has already sent visitors
 * without a session to /login; the API still checks every request.
 */
export default function SignedInLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
