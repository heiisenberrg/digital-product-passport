import type { Metadata } from 'next';
import { Suspense } from 'react';
import {
  PassportsSkeleton,
  PassportsView,
} from '@/features/passports/components/PassportsView';

export const metadata: Metadata = { title: 'Product Passports' };

/**
 * The Passports page: every published passport, withdrawn ones included. The
 * view reads its search, tab and page from the URL, so it waits for the
 * request behind a Suspense boundary.
 */
export default function PassportsPage() {
  return (
    <Suspense fallback={<PassportsSkeleton />}>
      <PassportsView />
    </Suspense>
  );
}
