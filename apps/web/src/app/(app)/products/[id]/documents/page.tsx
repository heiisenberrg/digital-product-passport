import type { Metadata } from 'next';
import { Suspense } from 'react';
import {
  EditProductView,
  EditorSkeleton,
} from '@/features/products/components/ProductEditor';

export const metadata: Metadata = { title: 'Documents' };

/** The product editor's Documents tab: manual, warranty and datasheet PDFs. */
export default function ProductDocumentsPage() {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <EditProductView section="documents" />
    </Suspense>
  );
}
