import type { Metadata } from 'next';
import { Suspense } from 'react';
import {
  EditProductView,
  EditorSkeleton,
} from '@/features/products/components/ProductEditor';

export const metadata: Metadata = { title: 'Images' };

/** The product editor's Images tab: the cover image and the gallery. */
export default function ProductImagesPage() {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <EditProductView section="images" />
    </Suspense>
  );
}
