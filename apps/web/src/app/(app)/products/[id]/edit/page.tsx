import type { Metadata } from 'next';
import { Suspense } from 'react';
import {
  EditProductView,
  EditorSkeleton,
} from '@/features/products/components/ProductEditor';

export const metadata: Metadata = { title: 'Edit product' };

/**
 * The product editor's General information tab. The product id comes from the
 * URL, known only per request, so the editor streams in after the shell.
 */
export default function EditProductPage() {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <EditProductView section="general" />
    </Suspense>
  );
}
