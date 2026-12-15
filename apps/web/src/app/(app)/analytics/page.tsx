import type { Metadata } from 'next';
import { AnalyticsView } from '@/features/analytics/components/AnalyticsView';

export const metadata: Metadata = { title: 'Analytics' };

/** The Analytics page: QR scans and direct visits to the passports. */
export default function AnalyticsPage() {
  return <AnalyticsView />;
}
