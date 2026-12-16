import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CompareView } from '@/features/versions/components/CompareView';
import { PastVersionSkeleton } from '@/features/versions/components/PastVersionView';

export const metadata: Metadata = { title: 'Compare versions' };

/** Two versions side by side, or the saved changes against the live one. */
export default function ComparePage() {
  return (
    <Suspense fallback={<PastVersionSkeleton />}>
      <CompareView />
    </Suspense>
  );
}
