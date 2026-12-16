import type { Metadata } from 'next';
import { Suspense } from 'react';
import {
  PastVersionSkeleton,
  PastVersionView,
} from '@/features/versions/components/PastVersionView';

export const metadata: Metadata = { title: 'Past version' };

/** One published version of a product's passport, for the back office. */
export default function PastVersionPage() {
  return (
    <Suspense fallback={<PastVersionSkeleton />}>
      <PastVersionView />
    </Suspense>
  );
}
