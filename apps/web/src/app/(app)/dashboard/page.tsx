import type { Metadata } from 'next';
import { DashboardView } from '@/features/dashboard/components/DashboardView';

export const metadata: Metadata = { title: 'Dashboard' };

/** GET /dashboard, where signing in lands: the catalogue at a glance. */
export default function DashboardPage() {
  return <DashboardView />;
}
