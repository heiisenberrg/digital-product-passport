import type { Metadata } from 'next';
import { AdminOnly } from '@/features/auth/components/AdminOnly';
import { CategoriesView } from '@/features/categories/components/CategoriesView';

export const metadata: Metadata = { title: 'Categories' };

/** The Categories page: administrators add, rename and archive product categories. */
export default function CategoriesPage() {
  return (
    <AdminOnly>
      <CategoriesView />
    </AdminOnly>
  );
}
