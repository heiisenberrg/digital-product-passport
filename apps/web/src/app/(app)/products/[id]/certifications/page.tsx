import type { Metadata } from 'next';
import { Suspense } from 'react';
import {
  EditProductView,
  EditorSkeleton,
} from '@/features/products/components/ProductEditor';

export const metadata: Metadata = { title: 'Certifications' };

/** The product editor's Certifications tab: certificates with their PDFs. */
export default function ProductCertificationsPage() {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <EditProductView section="certifications" />
    </Suspense>
  );
}
