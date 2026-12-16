import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminOnly } from '@/features/auth/components/AdminOnly';
import {
  DeletedProductsSkeleton,
  DeletedProductsView,
} from '@/features/products/components/DeletedProductsView';

export const metadata: Metadata = { title: 'Deleted products' };

/**
 * Products › Deleted: administrators restore deleted products here. The view
 * reads its page from the URL, so it waits behind a Suspense boundary.
 */
export default function DeletedProductsPage() {
  return (
    <AdminOnly>
      <Suspense fallback={<DeletedProductsSkeleton />}>
        <DeletedProductsView />
      </Suspense>
    </AdminOnly>
  );
}
