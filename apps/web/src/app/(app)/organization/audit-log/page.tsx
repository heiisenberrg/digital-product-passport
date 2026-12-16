import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminOnly } from '@/features/auth/components/AdminOnly';
import {
  AuditLogSkeleton,
  AuditLogView,
} from '@/features/audit/components/AuditLogView';

export const metadata: Metadata = { title: 'Audit log' };

/**
 * Organization › Audit log: administrators see every change in the back
 * office. The view reads its filters and page from the URL, so it waits
 * behind a Suspense boundary.
 */
export default function AuditLogPage() {
  return (
    <AdminOnly>
      <Suspense fallback={<AuditLogSkeleton />}>
        <AuditLogView />
      </Suspense>
    </AdminOnly>
  );
}
