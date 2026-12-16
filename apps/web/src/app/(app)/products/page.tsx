import type { Metadata } from 'next';
import { Suspense } from 'react';
import {
  ProductsSkeleton,
  ProductsView,
} from '@/features/products/components/ProductsView';

export const metadata: Metadata = { title: 'Products' };

/**
 * The Products page: every product of the organization, drafts and published.
 * The view reads its search, filters and page from the URL, so it waits for
 * the request behind a Suspense boundary.
 */
export default function ProductsPage() {
  return (
    <Suspense fallback={<ProductsSkeleton />}>
      <ProductsView />
    </Suspense>
  );
}
