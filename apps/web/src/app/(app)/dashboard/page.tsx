import ViewInArOutlined from '@mui/icons-material/ViewInArOutlined';
import Stack from '@mui/material/Stack';
import type { Metadata } from 'next';
import { EmptyState } from '@/components/feedback/EmptyState';
import { DashboardHeader } from '@/features/dashboard/components/DashboardHeader';

export const metadata: Metadata = { title: 'Dashboard' };

/**
 * GET /dashboard, where signing in lands. Its figures (products, passports,
 * scans) arrive with the products and analytics; until then it says so.
 */
export default function DashboardPage() {
  return (
    <Stack sx={{ gap: 6 }}>
      <DashboardHeader />
      <EmptyState icon={ViewInArOutlined} title="No products yet">
        Figures for your catalogue, its passports and their scans appear here
        once products are added.
      </EmptyState>
    </Stack>
  );
}
