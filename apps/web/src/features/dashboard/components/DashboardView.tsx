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
import { CountUp } from '@/components/motion/CountUp';
import { useFirstVisit } from '@/components/motion/useFirstVisit';
import { RecentActivity } from '@/features/audit/components/RecentActivity';
import { useCurrentUser } from '@/features/auth/session';
import { BarList } from '@/features/analytics/components/BarList';
import { StatCard } from '@/features/analytics/components/StatCard';
import { NewProductButton } from '@/features/products/components/NewProductButton';
import { ProductQuickSearch } from '@/features/products/components/ProductQuickSearch';
import { useFormats, useMessages } from '@/i18n/I18nProvider';
import { ApiError } from '@/lib/api/client';
import { type Dashboard, useDashboard } from '../api';
import { liveShare } from '../figures';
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
 * (administrators) and what needs attention. Before the first product ever,
 * a way to create it.
 */
export function DashboardView() {
  const dashboard = useDashboard();
  const isAdmin = useCurrentUser().data?.role === 'ADMIN';
  const t = useMessages();
  const words = t.insights.dashboard;
  const data = dashboard.data;
  // Only an organization that never had anything: once every product is
  // deleted, its withdrawn passports and their views are still real figures.
  const firstRun = data !== undefined && neverUsed(data);
  // The figures count up and the bars grow on the first visit, once the data
  // is there; coming back from another page, they are simply there.
  const animate = useFirstVisit('dashboard', Boolean(data));

  return (
    <Stack sx={{ gap: 6 }}>
      <DashboardHeader
        actions={
          data &&
          !firstRun && (
            <>
              <ProductQuickSearch />
              <NewProductButton label={words.newProduct} />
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
              {t.common.retry}
            </Button>
          }
        >
          {words.loadFailed}
          {dashboard.error instanceof ApiError &&
            ` ${t.insights.reference} ${dashboard.error.body.requestId}.`}
        </Alert>
      ) : !data ? (
        <DashboardSkeleton />
      ) : firstRun ? (
        <>
          <FirstRunFigures />
          <EmptyState
            icon={Inventory2Outlined}
            title={words.firstProduct}
            action={<NewProductButton label={words.firstProduct} />}
          >
            {words.firstProductBody}
          </EmptyState>
        </>
      ) : (
        <>
          <Figures data={data} animate={animate} />
          <Box sx={ROW}>
            <WeekChart
              week={data.week}
              today={data.views.today}
              animate={animate}
            />
            <MostViewed products={data.topProducts} animate={animate} />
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

/** No products, and no passport or scan ever. */
function neverUsed({ products, passports, views }: Dashboard): boolean {
  return products.total === 0 && passports.created === 0 && views.total === 0;
}

/** A figure's emphasised part, e.g. the "+3" of "+3 added this month". */
function Strong({ children }: { children: string }) {
  return (
    <Box component="strong" sx={{ fontWeight: 600, color: 'text.primary' }}>
      {children}
    </Box>
  );
}

function Figures({ data, animate }: { data: Dashboard; animate: boolean }) {
  const { products, passports, views } = data;
  const t = useMessages();
  const words = t.insights.dashboard;
  const fmt = useFormats();
  const change = fmt.weekChange(views.thisWeek, views.previousWeek);
  return (
    <Box component="section" aria-label={words.keyFigures} sx={FIGURES_GRID}>
      <StatCard
        label={words.totalProducts}
        icon={Inventory2Outlined}
        value={<CountUp value={products.total} animate={animate} />}
        note={
          products.addedThisMonth > 0 ? (
            <>
              <Strong>{`+${fmt.number(products.addedThisMonth)}`}</Strong>{' '}
              {words.addedThisMonth}
            </>
          ) : (
            words.noneAddedThisMonth
          )
        }
      />
      <StatCard
        label={words.publishedPassports}
        icon={BadgeOutlined}
        value={<CountUp value={passports.live} animate={animate} />}
        note={
          passports.live > 0
            ? words.catalogueLive(liveShare(passports.live, products.total))
            : words.publishToCreate
        }
      />
      <StatCard
        label={words.qrCodes}
        icon={QrCode2Outlined}
        value={<CountUp value={passports.created} animate={animate} />}
        note={
          passports.created === 0
            ? words.createdOnPublish
            : passports.withdrawn === 0
              ? words.noneWithdrawn
              : words.withdrawn(passports.withdrawn)
        }
      />
      <StatCard
        label={words.totalViews}
        icon={VisibilityOutlined}
        value={<CountUp value={views.total} animate={animate} />}
        note={
          views.total === 0 ? (
            t.insights.noScansYet
          ) : change ? (
            <>
              <Strong>{change}</Strong> {words.vsPreviousWeek}
            </>
          ) : (
            <>
              <Strong>{fmt.number(views.thisWeek)}</Strong> {words.thisWeek}
            </>
          )
        }
      />
    </Box>
  );
}

/** Before anything was ever made: zeros, and what each figure waits for. */
function FirstRunFigures() {
  const t = useMessages();
  const words = t.insights.dashboard;
  return (
    <Box component="section" aria-label={words.keyFigures} sx={FIGURES_GRID}>
      <StatCard
        label={words.totalProducts}
        value="0"
        note={words.noProductsYet}
      />
      <StatCard
        label={words.publishedPassports}
        value="0"
        note={words.publishToCreate}
      />
      <StatCard label={words.qrCodes} value="0" note={words.createdOnPublish} />
      <StatCard
        label={words.totalViews}
        value="0"
        note={t.insights.noScansYet}
      />
    </Box>
  );
}

/** Views ever, the leader's bar in the accent colour and the rest relative to it. */
function MostViewed({
  products,
  animate,
}: {
  products: Dashboard['topProducts'];
  animate: boolean;
}) {
  const titleId = useId();
  const t = useMessages();
  const fmt = useFormats();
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
        {t.insights.mostViewed}
      </Typography>
      {products.length === 0 ? (
        <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
          {t.insights.dashboard.noViewsYet}
        </Typography>
      ) : (
        <BarList
          ranked
          grow={animate}
          rows={products.map((product, index) => ({
            key: product.id,
            label: `${index + 1} · ${product.name}`,
            value: fmt.number(product.views),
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
