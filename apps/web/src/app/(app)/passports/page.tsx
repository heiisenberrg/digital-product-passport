import type { Metadata } from 'next';
import { PassportsView } from '@/features/passports/components/PassportsView';

export const metadata: Metadata = { title: 'Product Passports' };

/** The Passports page: every published passport, withdrawn ones included. */
export default function PassportsPage() {
  return <PassportsView />;
}
