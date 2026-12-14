import type { Metadata } from 'next';
import { Suspense } from 'react';
import {
  EditProductView,
  EditorSkeleton,
} from '@/features/products/components/ProductEditor';

export const metadata: Metadata = { title: 'Materials' };

/** The product editor's Materials tab: the composition table. */
export default function ProductMaterialsPage() {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <EditProductView section="materials" />
    </Suspense>
  );
}
