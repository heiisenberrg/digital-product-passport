import type { Metadata } from 'next';
import { NewProductView } from '@/features/products/components/ProductEditor';

export const metadata: Metadata = { title: 'New product' };

/** The New product page: the General information form, saved as a draft. */
export default function NewProductPage() {
  return <NewProductView />;
}
