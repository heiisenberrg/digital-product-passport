import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { useId } from 'react';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { DURATION, KEYFRAMES, play, STAGGER } from '@/components/motion/motion';
import { shortWeekdayOf } from '@/features/analytics/chart';
import { useFormats, useLocale, useMessages } from '@/i18n/I18nProvider';
import type { Dashboard } from '../api';
import { weekBars } from '../figures';

/** The tallest bar's height; the rest of the plot is room for its number. */
const TALLEST = 180;

/**
 * "Scans · last 7 days": a bar per day with its number on top, the busiest
 * in bold and today in the accent colour. QR scans and direct visits
 * together; Analytics splits them. For screen readers, a table instead.
 */
export function WeekChart({
  week,
  today,
  animate = true,
}: {
  week: Dashboard['week'];
  today: number;
  /** False shows the bars at their height straight away: a page come back to. */
  animate?: boolean;
}) {
  const titleId = useId();
  const t = useMessages();
  const fmt = useFormats();
  const locale = useLocale();
  const bars = weekBars(week);
  const total = bars.reduce((sum, bar) => sum + bar.scans, 0);

  return (
    <Card
      component="section"
      aria-labelledby={titleId}
      sx={{
        position: 'relative',
        flex: '2 1 520px',
        minWidth: 0,
        pt: 5,
        px: 6,
        pb: 6,
        display: 'flex',
        flexDirection: 'column',
        gap: 5,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 3,
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography
            id={titleId}
            component="h2"
            sx={{ fontSize: 16, lineHeight: '24px', fontWeight: 600 }}
          >
            {t.insights.scansLastDays(7)}
          </Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            <Box component="strong" sx={{ color: 'text.primary' }}>
              {fmt.number(total)}
            </Box>{' '}
            {t.insights.scanNoun(total)} ·{' '}
            {t.insights.dashboard.todayCount(today)}
          </Typography>
        </Box>
        <Link
          component={NextLink}
          href="/analytics"
          underline="hover"
          sx={{
            color: 'dpp.link',
            fontSize: 14,
            fontWeight: 500,
            minHeight: 44,
            display: 'inline-flex',
            alignItems: 'center',
          }}
        >
          {t.insights.dashboard.viewAnalytics}
        </Link>
      </Box>

      <Box aria-hidden="true">
        <Box
          sx={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: { xs: 2, sm: 3 },
            height: 236,
            pb: 1,
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          {bars.map((bar, index) => (
            <Box
              key={bar.date}
              sx={{
                flex: 1,
                minWidth: 0,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: '6px',
              }}
            >
              <Typography
                component="span"
                sx={{
                  fontSize: 12,
                  fontWeight: bar.today || bar.peak ? 600 : 400,
                  color: bar.today
                    ? 'dpp.chartHighlightText'
                    : bar.peak
                      ? 'text.primary'
                      : 'text.secondary',
                }}
              >
                {fmt.number(bar.scans)}
              </Typography>
              <Box
                sx={{
                  width: '100%',
                  maxWidth: 56,
                  height: Math.round(bar.fraction * TALLEST),
                  borderRadius: '6px 6px 2px 2px',
                  bgcolor: bar.today ? 'dpp.chartHighlight' : 'dpp.chartBar',
                  // The bars rise one after another, oldest day first.
                  transformOrigin: 'bottom',
                  ...(animate &&
                    play(KEYFRAMES.growY, DURATION.bar, index * STAGGER)),
                }}
              />
            </Box>
          ))}
        </Box>
        <Box sx={{ display: 'flex', gap: { xs: 2, sm: 3 }, mt: 2 }}>
          {bars.map((bar) => (
            <Typography
              key={bar.date}
              component="span"
              sx={{
                flex: 1,
                minWidth: 0,
                textAlign: 'center',
                fontSize: 12,
                fontWeight: bar.today ? 600 : 400,
                color: bar.today ? 'dpp.chartHighlightText' : 'text.secondary',
              }}
            >
              {bar.today ? t.insights.today : shortWeekdayOf(bar.date, locale)}
            </Typography>
          ))}
        </Box>
      </Box>

      <Box component="table" sx={visuallyHidden}>
        <caption>{t.insights.dashboard.scansPerDay}</caption>
        <thead>
          <tr>
            <th scope="col">{t.insights.day}</th>
            <th scope="col">{t.common.scans}</th>
          </tr>
        </thead>
        <tbody>
          {bars.map((bar) => (
            <tr key={bar.date}>
              <th scope="row">
                {bar.today ? t.insights.today : fmt.day(bar.date)}
              </th>
              <td>{bar.scans}</td>
            </tr>
          ))}
        </tbody>
      </Box>
    </Card>
  );
}
