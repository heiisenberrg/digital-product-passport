import type { Metadata } from 'next';
import { ProductsView } from '@/features/products/components/ProductsView';

export const metadata: Metadata = { title: 'Products' };

/** The Products page: every product of the organization, drafts and published. */
export default function ProductsPage() {
  return <ProductsView />;
}
