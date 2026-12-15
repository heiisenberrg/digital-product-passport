import type { Metadata } from 'next';
import { Suspense } from 'react';
import {
  EditProductView,
  EditorSkeleton,
} from '@/features/products/components/ProductEditor';

export const metadata: Metadata = { title: 'Preview' };

/** The product editor's Preview tab: the saved draft as its passport page. */
export default function ProductPreviewPage() {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <EditProductView section="preview" />
    </Suspense>
  );
}
