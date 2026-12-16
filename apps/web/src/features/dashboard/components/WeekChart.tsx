import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { useId } from 'react';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { weekdayOf } from '@/features/analytics/chart';
import { formatDay } from '@/lib/format/date';
import { formatNumber } from '@/lib/format/number';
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
}: {
  week: Dashboard['week'];
  today: number;
}) {
  const titleId = useId();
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
            Scans · last 7 days
          </Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            <Box component="strong" sx={{ color: 'text.primary' }}>
              {formatNumber(total)}
            </Box>{' '}
            {total === 1 ? 'scan' : 'scans'} · {formatNumber(today)} today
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
          View analytics →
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
          {bars.map((bar) => (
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
                {formatNumber(bar.scans)}
              </Typography>
              <Box
                sx={{
                  width: '100%',
                  maxWidth: 56,
                  height: Math.round(bar.fraction * TALLEST),
                  borderRadius: '6px 6px 2px 2px',
                  bgcolor: bar.today ? 'dpp.chartHighlight' : 'dpp.chartBar',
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
              {bar.today ? 'Today' : weekdayOf(bar.date).slice(0, 3)}
            </Typography>
          ))}
        </Box>
      </Box>

      <Box component="table" sx={visuallyHidden}>
        <caption>Scans per day, last 7 days</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Scans</th>
          </tr>
        </thead>
        <tbody>
          {bars.map((bar) => (
            <tr key={bar.date}>
              <th scope="row">{bar.today ? 'Today' : formatDay(bar.date)}</th>
              <td>{bar.scans}</td>
            </tr>
          ))}
        </tbody>
      </Box>
    </Card>
  );
}
