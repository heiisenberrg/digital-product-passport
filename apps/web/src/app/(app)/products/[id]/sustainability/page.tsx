import type { Metadata } from 'next';
import { Suspense } from 'react';
import {
  EditProductView,
  EditorSkeleton,
} from '@/features/products/components/ProductEditor';

export const metadata: Metadata = { title: 'Sustainability' };

/** The product editor's Sustainability tab: the five passport figures. */
export default function ProductSustainabilityPage() {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <EditProductView section="sustainability" />
    </Suspense>
  );
}
