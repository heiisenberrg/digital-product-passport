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
import { useFormats, useLocale, useMessages } from '@/i18n/I18nProvider';
import type { Locale } from '@/i18n/locale';
import { messagesFor } from '@/i18n/messages';
import { ApiError } from '@/lib/api/client';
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

const PERIODS: Period[] = ['7', '30', '90'];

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
  const t = useMessages();
  const words = t.insights.analytics;
  const fmt = useFormats();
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
        title={t.common.analytics}
        subtitle={
          data ? (
            words.subtitle(fmt.timeZone(data.timeZone))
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
              name={unknownProduct ? words.unknownProduct : product?.name}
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
              {words.showAll}
            </Button>
          }
        >
          {words.notYours}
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
              {t.common.retry}
            </Button>
          }
        >
          {words.loadFailed}
          {analytics.error instanceof ApiError &&
            ` ${t.insights.reference} ${analytics.error.body.requestId}.`}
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
              title={t.insights.noScansYet}
              action={
                <Button variant="outlined" color="inherit" onClick={showAll}>
                  {words.showAll}
                </Button>
              }
            >
              {words.productNoScans(product.name)}
            </EmptyState>
          ) : data.lastScanAt === null ? (
            <EmptyState
              icon={QrCodeScannerOutlined}
              title={t.insights.noScansYet}
              action={
                <Button
                  variant="outlined"
                  color="inherit"
                  component={NextLink}
                  href="/passports"
                >
                  {words.viewPassports}
                </Button>
              }
            >
              {words.noScansBody}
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
  const words = useMessages().insights.analytics;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
      <Box
        component="label"
        htmlFor={id}
        sx={{ fontSize: 14, color: 'dpp.textBody' }}
      >
        {words.period}
      </Box>
      <Select
        native
        value={value}
        onChange={(event) => {
          const chosen = PERIODS.find(
            (period) => period === event.target.value,
          );
          if (chosen) onChange(chosen);
        }}
        input={<OutlinedInput />}
        inputProps={{ id }}
        sx={{ fontSize: 14, '& select.MuiNativeSelect-select': { pr: '32px' } }}
      >
        {PERIODS.map((period) => (
          <option key={period} value={period}>
            {words.lastDays(Number(period))}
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
  const words = useMessages().insights.analytics;
  const fmt = useFormats();
  const locale = useLocale();
  const none: ReactNode = <span aria-hidden>—</span>;
  const last = data.lastScanAt;
  return (
    <Box
      component="section"
      aria-label={product ? words.figuresFor(product.name) : words.figures}
      sx={FIGURES_GRID}
    >
      <StatCard
        label={words.scansToday}
        value={fmt.number(data.scansToday)}
        note={last ? words.lastScan(fmt.ago(new Date(last))) : none}
      />
      <StatCard
        label={words.weeklyScans}
        value={fmt.number(data.scansThisWeek)}
        note={last ? words.alwaysLastWeek : none}
      />
      <StatCard
        label={words.dailyAverage}
        value={fmt.number(data.dailyAverage)}
        note={last ? averageNote(data, locale) : none}
      />
      <StatCard
        label={words.countriesReached}
        value={fmt.number(data.countriesReached)}
        note={last ? words.approximateLocation : none}
      />
    </Box>
  );
}

/** "Over the last 7 days · peak Saturday 334"; 30 and 90 days name the date. */
function averageNote({ days, peak, daily }: Analytics, locale: Locale): string {
  const words = messagesFor(locale).insights.analytics;
  const over = words.overLastDays(days);
  if (!peak) return over;
  const today = daily.at(-1)?.date;
  const when =
    peak.date === today
      ? words.peakToday
      : days === 7
        ? weekdayOf(peak.date, locale)
        : dayMonthOf(peak.date, locale);
  return `${over} · ${words.peak(when, peak.scans)}`;
}

/**
 * The organization's period: the chart beside the most viewed products (each
 * a link to its own analytics), the breakdowns, and the latest scans.
 */
function Details({ data, days }: { data: Analytics; days: Period }) {
  const mostViewedId = useId();
  const t = useMessages().insights;
  const words = t.analytics;
  const fmt = useFormats();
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
          title={t.scansLastDays(data.days)}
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
            {t.mostViewed}
          </Typography>
          {data.topProducts.length === 0 ? (
            <Quiet>{words.noViewsInPeriod}</Quiet>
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
                value: fmt.number(product.views),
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
          title={words.countries}
          breakdown={data.countries}
          others={words.others}
          // A country's value is its code: "IT" is "Italy" · "Italia".
          labelOf={(item) =>
            fmt.country({ code: item.value, name: item.label })
          }
        />
        <BreakdownCard
          title={words.browsers}
          breakdown={data.browsers}
          others={words.others}
        />
        <BreakdownCard
          title={words.operatingSystems}
          breakdown={data.operatingSystems}
          others={words.others}
        />
        <BreakdownCard
          title={words.browserLanguages}
          breakdown={data.languages}
          others={words.otherLanguages}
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
  const t = useMessages().insights;
  const fmt = useFormats();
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
          title={t.scansLastDays(data.days)}
          subtitle={
            <>
              {product.name} ·{' '}
              <Box component="strong" sx={{ color: 'text.primary' }}>
                {fmt.number(data.scans)}
              </Box>{' '}
              {t.scanNoun(data.scans)}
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
  const t = useMessages().insights;
  const words = t.analytics;
  const fmt = useFormats();
  const qr = daily.reduce((sum, day) => sum + day.qr, 0);
  const direct = daily.reduce((sum, day) => sum + day.direct, 0);
  const total = qr + direct;
  const sources = [
    { key: 'qr', label: words.qrCode, count: qr, color: 'dpp.chartHighlight' },
    {
      key: 'direct',
      label: words.direct,
      count: direct,
      color: 'dpp.chartBar',
    },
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
        {words.scansBySource}
      </Typography>
      {total === 0 ? (
        <Quiet>{words.noScansInPeriod}</Quiet>
      ) : (
        <>
          <Box
            role="img"
            aria-label={sources
              .map(
                (source) =>
                  `${source.label} ${fmt.number(source.count)} ${t.scanNoun(source.count)}, ${shareOf(source.count, total).replace('%', ` ${words.percent}`)}`,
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
                    {fmt.number(source.count)}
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
 * others") and the scans that didn't tell ("Unknown"). Labels are the API's
 * (browser and system names are data) unless `labelOf` words them.
 */
function BreakdownCard({
  title,
  breakdown,
  others,
  labelOf = (item) => item.label,
  monoValues = false,
}: {
  title: string;
  breakdown: Breakdown;
  /** "19 others", in the gender of what the card counts. */
  others: (count: number) => string;
  labelOf?: (item: Breakdown['top'][number]) => string;
  monoValues?: boolean;
}) {
  const headingId = useId();
  const words = useMessages().insights.analytics;
  const { total } = breakdown;
  const row = (key: string, label: string, count: number, mono = false) => ({
    key,
    label,
    value: shareOf(count, total),
    fraction: total ? count / total : 0,
    mono,
  });
  const rows: BarRow[] = breakdown.top.map((item) =>
    row(item.value, labelOf(item), item.count, monoValues),
  );
  if (breakdown.others.count > 0) {
    rows.push(
      row('others', others(breakdown.others.values), breakdown.others.count),
    );
  }
  if (breakdown.unknown > 0) {
    rows.push(row('unknown', words.unknown, breakdown.unknown));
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
        <Quiet>{words.noScansInPeriod}</Quiet>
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
  const t = useMessages();
  return (
    <Stack sx={{ gap: 5 }}>
      <PageHeader
        title={t.common.analytics}
        subtitle={<Skeleton width={340} />}
      />
      <AnalyticsSkeleton />
    </Stack>
  );
}

function AnalyticsSkeleton() {
  const words = useMessages().insights.analytics;
  return (
    <Stack role="status" aria-label={words.loading} sx={{ gap: 5 }}>
      <Box sx={FIGURES_GRID}>
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} variant="rounded" height={124} />
        ))}
      </Box>
      <Skeleton variant="rounded" height={360} />
    </Stack>
  );
}
