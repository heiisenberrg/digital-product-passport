import type { Metadata } from 'next';
import { AdminOnly } from '@/features/auth/components/AdminOnly';
import { UsersView } from '@/features/users/components/UsersView';

export const metadata: Metadata = { title: 'Users' };

/** The Users page: administrators add people, change roles and deactivate them. */
export default function UsersPage() {
  return (
    <AdminOnly>
      <UsersView />
    </AdminOnly>
  );
}
