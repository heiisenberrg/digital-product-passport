'use client';

import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import QrCode2Outlined from '@mui/icons-material/QrCode2Outlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useId } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { RecentActivity } from '@/features/audit/components/RecentActivity';
import { useCurrentUser } from '@/features/auth/session';
import { BarList } from '@/features/analytics/components/BarList';
import { StatCard } from '@/features/analytics/components/StatCard';
import { NewProductButton } from '@/features/products/components/NewProductButton';
import { ProductQuickSearch } from '@/features/products/components/ProductQuickSearch';
import { ApiError } from '@/lib/api/client';
import { formatNumber } from '@/lib/format/number';
import { type Dashboard, useDashboard } from '../api';
import { liveShare, weekChange } from '../figures';
import { DashboardHeader } from './DashboardHeader';
import { NeedsAttention } from './NeedsAttention';
import { WeekChart } from './WeekChart';

const FIGURES_GRID = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
  gap: 4,
} as const;

const ROW = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 4,
  alignItems: 'stretch',
} as const;

/**
 * Where signing in lands: the catalogue, its passports and their views at a
 * glance, the week's scans, the most viewed products, the latest changes
 * (administrators) and what needs attention. Before the first product, a way
 * to create it.
 */
export function DashboardView() {
  const dashboard = useDashboard();
  const isAdmin = useCurrentUser().data?.role === 'ADMIN';
  const data = dashboard.data;
  const firstRun = data?.products.total === 0;

  return (
    <Stack sx={{ gap: 6 }}>
      <DashboardHeader
        actions={
          data &&
          !firstRun && (
            <>
              <ProductQuickSearch />
              <NewProductButton label="New product" />
            </>
          )
        }
      />
      {dashboard.isError ? (
        <Alert
          severity="error"
          action={
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              onClick={() => dashboard.refetch()}
            >
              Try again
            </Button>
          }
        >
          Couldn’t load the dashboard.
          {dashboard.error instanceof ApiError &&
            ` Reference ${dashboard.error.body.requestId}.`}
        </Alert>
      ) : !data ? (
        <DashboardSkeleton />
      ) : firstRun ? (
        <>
          <FirstRunFigures />
          <EmptyState
            icon={Inventory2Outlined}
            title="Create your first product"
            action={<NewProductButton label="Create your first product" />}
          >
            Add its details, materials, sustainability data, certifications and
            documents. When you publish it, DPP Studio creates its passport,
            public link and QR code.
          </EmptyState>
        </>
      ) : (
        <>
          <Figures data={data} />
          <Box sx={ROW}>
            <WeekChart week={data.week} today={data.views.today} />
            <MostViewed products={data.topProducts} />
          </Box>
          <Box sx={ROW}>
            {isAdmin && <RecentActivity />}
            <NeedsAttention attention={data.attention} />
          </Box>
        </>
      )}
    </Stack>
  );
}

/** A figure's emphasised part, e.g. the "+3" of "+3 added this month". */
function Strong({ children }: { children: string }) {
  return (
    <Box component="strong" sx={{ fontWeight: 600, color: 'text.primary' }}>
      {children}
    </Box>
  );
}

function Figures({ data }: { data: Dashboard }) {
  const { products, passports, views } = data;
  const change = weekChange(views.thisWeek, views.previousWeek);
  return (
    <Box component="section" aria-label="Key figures" sx={FIGURES_GRID}>
      <StatCard
        label="Total products"
        icon={Inventory2Outlined}
        value={formatNumber(products.total)}
        note={
          products.addedThisMonth > 0 ? (
            <>
              <Strong>{`+${formatNumber(products.addedThisMonth)}`}</Strong>{' '}
              added this month
            </>
          ) : (
            'None added this month'
          )
        }
      />
      <StatCard
        label="Published passports"
        icon={BadgeOutlined}
        value={formatNumber(passports.live)}
        note={
          passports.live > 0
            ? `${liveShare(passports.live, products.total)}% of catalogue live`
            : 'Publish a product to create one'
        }
      />
      <StatCard
        label="QR codes generated"
        icon={QrCode2Outlined}
        value={formatNumber(passports.created)}
        note={
          passports.created === 0
            ? 'Created on publish'
            : passports.withdrawn === 0
              ? 'None withdrawn'
              : `${formatNumber(passports.withdrawn)} withdrawn`
        }
      />
      <StatCard
        label="Total passport views"
        icon={VisibilityOutlined}
        value={formatNumber(views.total)}
        note={
          views.total === 0 ? (
            'No scans yet'
          ) : change ? (
            <>
              <Strong>{change}</Strong> vs previous week
            </>
          ) : (
            <>
              <Strong>{formatNumber(views.thisWeek)}</Strong> this week
            </>
          )
        }
      />
    </Box>
  );
}

/** Before the first product: zeros, and what each figure waits for. */
function FirstRunFigures() {
  return (
    <Box component="section" aria-label="Key figures" sx={FIGURES_GRID}>
      <StatCard label="Total products" value="0" note="No products yet" />
      <StatCard
        label="Published passports"
        value="0"
        note="Publish a product to create one"
      />
      <StatCard
        label="QR codes generated"
        value="0"
        note="Created on publish"
      />
      <StatCard label="Total passport views" value="0" note="No scans yet" />
    </Box>
  );
}

/** Views ever, the leader's bar in the accent colour and the rest relative to it. */
function MostViewed({ products }: { products: Dashboard['topProducts'] }) {
  const titleId = useId();
  const leader = products[0]?.views ?? 0;
  return (
    <Card
      component="section"
      aria-labelledby={titleId}
      sx={{
        flex: '1 1 320px',
        minWidth: 0,
        py: 5,
        px: 6,
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
      }}
    >
      <Typography
        id={titleId}
        component="h2"
        sx={{ fontSize: 16, lineHeight: '24px', fontWeight: 600 }}
      >
        Most viewed products
      </Typography>
      {products.length === 0 ? (
        <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
          No views yet. Once a published passport is scanned or opened, its
          product appears here.
        </Typography>
      ) : (
        <BarList
          ranked
          rows={products.map((product, index) => ({
            key: product.id,
            label: `${index + 1} · ${product.name}`,
            value: formatNumber(product.views),
            fraction: leader > 0 ? product.views / leader : 0,
            highlight: index === 0,
          }))}
        />
      )}
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <>
      <Box sx={FIGURES_GRID}>
        {[0, 1, 2, 3].map((index) => (
          <Skeleton
            key={index}
            variant="rounded"
            height={138}
            sx={{ borderRadius: '12px' }}
          />
        ))}
      </Box>
      <Box sx={ROW}>
        <Skeleton
          variant="rounded"
          height={380}
          sx={{ flex: '2 1 520px', borderRadius: '12px' }}
        />
        <Skeleton
          variant="rounded"
          height={380}
          sx={{ flex: '1 1 320px', borderRadius: '12px' }}
        />
      </Box>
    </>
  );
}
