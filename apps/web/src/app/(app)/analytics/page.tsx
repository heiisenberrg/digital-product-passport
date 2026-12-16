import type { Metadata } from 'next';
import { Suspense } from 'react';
import {
  AnalyticsPageSkeleton,
  AnalyticsView,
} from '@/features/analytics/components/AnalyticsView';

export const metadata: Metadata = { title: 'Analytics' };

/**
 * The Analytics page: QR scans and direct visits to the passports. The view
 * reads its period and product from the URL, so it waits for the request
 * behind a Suspense boundary.
 */
export default function AnalyticsPage() {
  return (
    <Suspense fallback={<AnalyticsPageSkeleton />}>
      <AnalyticsView />
    </Suspense>
  );
}
