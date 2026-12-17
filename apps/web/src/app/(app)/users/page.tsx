import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminOnly } from '@/features/auth/components/AdminOnly';
import {
  UsersSkeleton,
  UsersView,
} from '@/features/users/components/UsersView';

export const metadata: Metadata = { title: 'Users' };

/**
 * The Users page: administrators add people, change roles and deactivate
 * them. The view reads its search from the URL, so it waits behind a Suspense
 * boundary.
 */
export default function UsersPage() {
  return (
    <AdminOnly>
      <Suspense fallback={<UsersSkeleton />}>
        <UsersView />
      </Suspense>
    </AdminOnly>
  );
}
