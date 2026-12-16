'use client';

import QrCodeScannerOutlined from '@mui/icons-material/QrCodeScannerOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Link from '@mui/material/Link';
import OutlinedInput from '@mui/material/OutlinedInput';
import Select from '@mui/material/Select';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { type ReactNode, useId } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PageHeader } from '@/components/layout/PageHeader';
import { ApiError } from '@/lib/api/client';
import { formatAgo, formatTimeZone } from '@/lib/format/date';
import { formatNumber } from '@/lib/format/number';
import { useUrlState } from '@/lib/search/useUrlState';
import {
  type Analytics,
  type AnalyticsProduct,
  type Breakdown,
  type Period,
  useAnalytics,
} from '../api';
import { dayMonthOf, shareOf, weekdayOf } from '../chart';
import { analyticsHref, readAnalytics, writeAnalytics } from '../list-params';
import { type BarRow, BarList } from './BarList';
import { LatestScans } from './LatestScans';
import { ProductPicker } from './ProductPicker';
import { ScansChart } from './ScansChart';
import { StatCard } from './StatCard';

const PERIODS: { value: Period; label: string }[] = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
];

const FIGURES_GRID = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
  gap: 4,
} as const;

/**
 * The Analytics page: QR scans and direct visits. Today and the week are
 * fixed; the period chooses the chart, the average, the most viewed products
 * and the breakdowns. Narrowed to one product, every figure is that product's
 * and the page shows its scans by source instead of the rankings. Days and
 * times are the organization's. The period and product live in the address
 * bar. Reads the URL: render inside <Suspense>.
 */
export function AnalyticsView() {
  const [state, setState] = useUrlState(readAnalytics, writeAnalytics);
  const analytics = useAnalytics(state.days, state.productId);
  const data = analytics.data;
  // While another product's figures load, the last ones stay: name the
  // product only once its own have arrived.
  const product =
    data?.product && data.product.id === state.productId ? data.product : null;
  const showAll = () => setState({ ...state, productId: undefined });
  const unknownProduct =
    analytics.error instanceof ApiError && analytics.error.status === 404;

  return (
    <Stack sx={{ gap: 5 }}>
      <PageHeader
        title="Analytics"
        subtitle={
          data ? (
            `QR scans and passport views · Times in ${formatTimeZone(data.timeZone)}`
          ) : (
            <Skeleton width={340} />
          )
        }
        actions={
          <>
            <PeriodSelect
              value={state.days}
              onChange={(days) => setState({ ...state, days })}
            />
            <ProductPicker
              productId={state.productId}
              name={unknownProduct ? 'Unknown product' : product?.name}
              onChange={(productId) => setState({ ...state, productId })}
            />
          </>
        }
      />

      {unknownProduct ? (
        <Alert
          severity="warning"
          action={
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              onClick={showAll}
            >
              Show all products
            </Button>
          }
        >
          This product isn’t one of your organization’s.
        </Alert>
      ) : analytics.isError ? (
        <Alert
          severity="error"
          action={
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              onClick={() => analytics.refetch()}
            >
              Try again
            </Button>
          }
        >
          Couldn’t load the analytics.
          {analytics.error instanceof ApiError &&
            ` Reference ${analytics.error.body.requestId}.`}
        </Alert>
      ) : !data ? (
        <AnalyticsSkeleton />
      ) : (
        <Stack
          aria-busy={analytics.isPlaceholderData}
          sx={{
            gap: 5,
            // The previous period's figures, until the new ones arrive.
            opacity: analytics.isPlaceholderData ? 0.6 : 1,
            transition: 'opacity 150ms',
          }}
        >
          <Figures data={data} product={product} />
          {data.lastScanAt === null && product ? (
            <EmptyState
              icon={QrCodeScannerOutlined}
              title="No scans yet"
              action={
                <Button variant="outlined" color="inherit" onClick={showAll}>
                  Show all products
                </Button>
              }
            >
              Scans of {product.name} appear here once its passport’s QR code is
              scanned or its page is opened.
            </EmptyState>
          ) : data.lastScanAt === null ? (
            <EmptyState
              icon={QrCodeScannerOutlined}
              title="No scans yet"
              action={
                <Button
                  variant="outlined"
                  color="inherit"
                  component={NextLink}
                  href="/passports"
                >
                  View passports
                </Button>
              }
            >
              Scans appear here once a published passport’s QR code is scanned
              or its page is opened. Each scan records the time, source,
              country, browser, operating system and language.
            </EmptyState>
          ) : product ? (
            <ProductDetails data={data} product={product} />
          ) : (
            <Details data={data} days={state.days} />
          )}
        </Stack>
      )}
    </Stack>
  );
}

function PeriodSelect({
  value,
  onChange,
}: {
  value: Period;
  onChange: (period: Period) => void;
}) {
  const id = useId();
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
      <Box
        component="label"
        htmlFor={id}
        sx={{ fontSize: 14, color: 'dpp.textBody' }}
      >
        Period
      </Box>
      <Select
        native
        value={value}
        onChange={(event) => {
          const chosen = PERIODS.find(
            (period) => period.value === event.target.value,
          );
          if (chosen) onChange(chosen.value);
        }}
        input={<OutlinedInput />}
        inputProps={{ id }}
        sx={{ fontSize: 14, '& select.MuiNativeSelect-select': { pr: '32px' } }}
      >
        {PERIODS.map((period) => (
          <option key={period.value} value={period.value}>
            {period.label}
          </option>
        ))}
      </Select>
    </Box>
  );
}

/** The four headline figures. Before the first scan their notes are dashes. */
function Figures({
  data,
  product,
}: {
  data: Analytics;
  product: AnalyticsProduct | null;
}) {
  const none: ReactNode = <span aria-hidden>—</span>;
  const last = data.lastScanAt;
  return (
    <Box
      component="section"
      aria-label={product ? `Scan figures for ${product.name}` : 'Scan figures'}
      sx={FIGURES_GRID}
    >
      <StatCard
        label="Scans today"
        value={formatNumber(data.scansToday)}
        note={
          last ? `QR and Direct · last scan ${formatAgo(new Date(last))}` : none
        }
      />
      <StatCard
        label="Weekly scans"
        value={formatNumber(data.scansThisWeek)}
        note={last ? 'Always the last 7 days' : none}
      />
      <StatCard
        label="Daily average"
        value={formatNumber(data.dailyAverage)}
        note={last ? averageNote(data) : none}
      />
      <StatCard
        label="Countries reached"
        value={formatNumber(data.countriesReached)}
        note={last ? 'Approximate location' : none}
      />
    </Box>
  );
}

/** "Over the last 7 days · peak Saturday 334"; 30 and 90 days name the date. */
function averageNote({ days, peak, daily }: Analytics): string {
  const over = `Over the last ${days} days`;
  if (!peak) return over;
  const today = daily.at(-1)?.date;
  const when =
    peak.date === today
      ? 'today'
      : days === 7
        ? weekdayOf(peak.date)
        : dayMonthOf(peak.date);
  return `${over} · peak ${when} ${formatNumber(peak.scans)}`;
}

/**
 * The organization's period: the chart beside the most viewed products (each
 * a link to its own analytics), the breakdowns, and the latest scans.
 */
function Details({ data, days }: { data: Analytics; days: Period }) {
  const mostViewedId = useId();
  const leader = data.topProducts[0]?.views ?? 0;
  return (
    <>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'stretch',
          gap: 4,
        }}
      >
        <ScansChart
          daily={data.daily}
          title={`Scans · last ${data.days} days`}
          sx={{ flex: '2 1 520px' }}
        />
        <Card
          component="section"
          aria-labelledby={mostViewedId}
          sx={{
            flex: '1 1 320px',
            minWidth: 0,
            p: '20px 24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <Typography
            id={mostViewedId}
            component="h2"
            sx={{ fontSize: 16, fontWeight: 600 }}
          >
            Most viewed products
          </Typography>
          {data.topProducts.length === 0 ? (
            <Quiet>No views in this period.</Quiet>
          ) : (
            <BarList
              rows={data.topProducts.map((product, index) => ({
                key: product.id,
                label: (
                  <Link
                    component={NextLink}
                    href={analyticsHref({ days, productId: product.id })}
                    underline="hover"
                    color="inherit"
                  >
                    {product.name}
                  </Link>
                ),
                value: formatNumber(product.views),
                fraction: leader ? product.views / leader : 0,
                highlight: index === 0,
              }))}
            />
          )}
        </Card>
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: 4,
        }}
      >
        <BreakdownCard
          title="Countries"
          breakdown={data.countries}
          others={(count) => (count === 1 ? '1 other' : `${count} others`)}
        />
        <BreakdownCard title="Browsers" breakdown={data.browsers} />
        <BreakdownCard
          title="Operating systems"
          breakdown={data.operatingSystems}
        />
        <BreakdownCard
          title="Browser languages"
          breakdown={data.languages}
          monoValues
        />
      </Box>

      <LatestScans scans={data.latestScans} timeZone={data.timeZone} />
    </>
  );
}

/**
 * One product's period: its chart beside its scans by source, and its latest
 * scans. The rankings and breakdowns are the organization's, so they're left
 * out.
 */
function ProductDetails({
  data,
  product,
}: {
  data: Analytics;
  product: AnalyticsProduct;
}) {
  return (
    <>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'stretch',
          gap: 4,
        }}
      >
        <ScansChart
          daily={data.daily}
          title={`Scans · last ${data.days} days`}
          subtitle={
            <>
              {product.name} ·{' '}
              <Box component="strong" sx={{ color: 'text.primary' }}>
                {formatNumber(data.scans)}
              </Box>{' '}
              {data.scans === 1 ? 'scan' : 'scans'}
            </>
          }
          sx={{ flex: '2 1 520px' }}
        />
        <ScansBySource daily={data.daily} />
      </Box>
      <LatestScans
        scans={data.latestScans}
        timeZone={data.timeZone}
        product={product.name}
      />
    </>
  );
}

/** The period's scans split into QR codes and direct visits: a bar and two rows. */
function ScansBySource({ daily }: { daily: Analytics['daily'] }) {
  const headingId = useId();
  const qr = daily.reduce((sum, day) => sum + day.qr, 0);
  const direct = daily.reduce((sum, day) => sum + day.direct, 0);
  const total = qr + direct;
  const sources = [
    { key: 'qr', label: 'QR code', count: qr, color: 'dpp.chartHighlight' },
    { key: 'direct', label: 'Direct', count: direct, color: 'dpp.chartBar' },
  ];
  return (
    <Card
      component="section"
      aria-labelledby={headingId}
      sx={{
        flex: '1 1 320px',
        minWidth: 0,
        p: '20px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
      }}
    >
      <Typography
        id={headingId}
        component="h2"
        sx={{ fontSize: 16, fontWeight: 600 }}
      >
        Scans by source
      </Typography>
      {total === 0 ? (
        <Quiet>No scans in this period.</Quiet>
      ) : (
        <>
          <Box
            role="img"
            aria-label={sources
              .map(
                (source) =>
                  `${source.label} ${formatNumber(source.count)} ${source.count === 1 ? 'scan' : 'scans'}, ${shareOf(source.count, total).replace('%', ' percent')}`,
              )
              .join('; ')}
            sx={{
              display: 'flex',
              gap: '2px',
              height: 14,
              borderRadius: '7px',
              overflow: 'hidden',
            }}
          >
            {sources.map(
              (source) =>
                source.count > 0 && (
                  <Box
                    key={source.key}
                    sx={{
                      width: `${(source.count / total) * 100}%`,
                      bgcolor: source.color,
                    }}
                  />
                ),
            )}
          </Box>
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 3,
              fontSize: 14,
            }}
          >
            {sources.map((source) => (
              <Box
                key={source.key}
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 3,
                }}
              >
                <Box
                  component="span"
                  sx={{ display: 'flex', alignItems: 'center', gap: 2 }}
                >
                  <Box
                    component="span"
                    aria-hidden
                    sx={{
                      width: 10,
                      height: 10,
                      borderRadius: '2px',
                      bgcolor: source.color,
                    }}
                  />
                  {source.label}
                </Box>
                <span>
                  <Typography component="span" variant="mono">
                    {formatNumber(source.count)}
                  </Typography>{' '}
                  · {shareOf(source.count, total)}
                </span>
              </Box>
            ))}
          </Box>
        </>
      )}
    </Card>
  );
}

/**
 * One field's share of the period's scans: the top 4, then the rest ("19
 * others") and the scans that didn't tell ("Unknown").
 */
function BreakdownCard({
  title,
  breakdown,
  others = () => 'Other',
  monoValues = false,
}: {
  title: string;
  breakdown: Breakdown;
  others?: (count: number) => string;
  monoValues?: boolean;
}) {
  const headingId = useId();
  const { total } = breakdown;
  const row = (key: string, label: string, count: number, mono = false) => ({
    key,
    label,
    value: shareOf(count, total),
    fraction: total ? count / total : 0,
    mono,
  });
  const rows: BarRow[] = breakdown.top.map((item) =>
    row(item.value, item.label, item.count, monoValues),
  );
  if (breakdown.others.count > 0) {
    rows.push(
      row('others', others(breakdown.others.values), breakdown.others.count),
    );
  }
  if (breakdown.unknown > 0) {
    rows.push(row('unknown', 'Unknown', breakdown.unknown));
  }

  return (
    <Card
      component="section"
      aria-labelledby={headingId}
      sx={{ p: 5, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      <Typography
        id={headingId}
        component="h2"
        sx={{ fontSize: 15, fontWeight: 600 }}
      >
        {title}
      </Typography>
      {total === 0 ? (
        <Quiet>No scans in this period.</Quiet>
      ) : (
        <BarList rows={rows} />
      )}
    </Card>
  );
}

function Quiet({ children }: { children: ReactNode }) {
  return (
    <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
      {children}
    </Typography>
  );
}

/** The page before the URL is known: the heading and the figures loading. */
export function AnalyticsPageSkeleton() {
  return (
    <Stack sx={{ gap: 5 }}>
      <PageHeader title="Analytics" subtitle={<Skeleton width={340} />} />
      <AnalyticsSkeleton />
    </Stack>
  );
}

function AnalyticsSkeleton() {
  return (
    <Stack role="status" aria-label="Loading the analytics" sx={{ gap: 5 }}>
      <Box sx={FIGURES_GRID}>
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} variant="rounded" height={124} />
        ))}
      </Box>
      <Skeleton variant="rounded" height={360} />
    </Stack>
  );
}
