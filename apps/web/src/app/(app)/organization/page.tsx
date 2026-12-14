import type { Metadata } from 'next';
import { AdminOnly } from '@/features/auth/components/AdminOnly';
import { OrganizationView } from '@/features/organization/components/OrganizationView';

export const metadata: Metadata = { title: 'Organization' };

/** The Organization page: administrators edit the profile public passports show. */
export default function OrganizationPage() {
  return (
    <AdminOnly>
      <OrganizationView />
    </AdminOnly>
  );
}
