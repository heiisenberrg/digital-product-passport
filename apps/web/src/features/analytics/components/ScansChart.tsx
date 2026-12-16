'use client';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import type { SxProps, Theme } from '@mui/material/styles';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { type ReactNode, useId } from 'react';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { useFormats, useLocale, useMessages } from '@/i18n/I18nProvider';
import type { Analytics } from '../api';
import {
  AXIS_STEPS,
  axisLabels,
  axisTop,
  dayMonthOf,
  shortWeekdayOf,
} from '../chart';

type Day = Analytics['daily'][number];

const PLOT_HEIGHT = 240;

/**
 * Scans per day as stacked bars, QR scans under direct visits, on a round
 * y-axis. The bars are drawn for the eye; a hidden table gives screen readers
 * the same numbers.
 */
export function ScansChart({
  daily,
  title,
  subtitle,
  sx,
}: {
  daily: Day[];
  title: string;
  /** Under the title: what the chart is of ("Arctic Trail Shell Jacket · 412 scans"). */
  subtitle?: ReactNode;
  sx?: SxProps<Theme>;
}) {
  const headingId = useId();
  const t = useMessages().insights;
  const words = t.analytics;
  const fmt = useFormats();
  const locale = useLocale();
  const top = axisTop(Math.max(0, ...daily.map((day) => day.qr + day.direct)));
  const ticks = Array.from(
    { length: AXIS_STEPS + 1 },
    (_, index) => (top / AXIS_STEPS) * (AXIS_STEPS - index),
  );
  const labels = axisLabels(
    daily.map((day) => day.date),
    locale,
  );
  const everyDay = daily.length <= 7;
  // A week's bars sit closer on a phone, so their labels fit under them.
  const gap = everyDay
    ? { xs: '6px', sm: '14px' }
    : daily.length <= 30
      ? '4px'
      : '1px';
  const radius = everyDay ? '4px 4px 0 0' : '2px 2px 0 0';
  const height = (count: number) => `${(count / top) * 100}%`;

  return (
    <Card
      component="section"
      aria-labelledby={headingId}
      sx={[
        {
          minWidth: 0,
          p: '20px 24px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
          // Holds the hidden table, which is absolutely positioned.
          position: 'relative',
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 3,
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography
            id={headingId}
            component="h2"
            sx={{ fontSize: 16, fontWeight: 600 }}
          >
            {title}
          </Typography>
          {subtitle && (
            <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
              {subtitle}
            </Typography>
          )}
        </Box>
        <Box
          aria-hidden="true"
          sx={{ display: 'flex', gap: 4, fontSize: 12, color: 'dpp.textBody' }}
        >
          <Swatch color="dpp.chartHighlight" label={words.qrScans} />
          <Swatch color="dpp.chartBar" label={words.directVisits} />
        </Box>
      </Box>

      <Box
        aria-hidden="true"
        sx={{
          display: 'grid',
          gridTemplateColumns: 'auto minmax(0, 1fr)',
          columnGap: 3,
          rowGap: '18px',
        }}
      >
        <Box
          sx={{
            height: PLOT_HEIGHT,
            pb: '2px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            fontSize: 11,
            color: 'text.secondary',
            textAlign: 'right',
          }}
        >
          {ticks.map((tick) => (
            <span key={tick}>{fmt.number(tick)}</span>
          ))}
        </Box>
        <Box
          sx={(theme) => {
            // The CSS variables, so the lines follow the colour scheme.
            const { dpp } = (theme.vars ?? theme).palette;
            const line = PLOT_HEIGHT / AXIS_STEPS;
            return {
              height: PLOT_HEIGHT,
              display: 'flex',
              alignItems: 'flex-end',
              gap,
              borderBottom: `1px solid ${dpp.inputBorder}`,
              // A gridline at every tick above 0.
              background: `repeating-linear-gradient(to top, transparent 0, transparent ${line - 1}px, ${dpp.separator} ${line - 1}px, ${dpp.separator} ${line}px)`,
            };
          }}
        >
          {daily.map((day) => (
            <Tooltip
              key={day.date}
              title={words.dayTooltip(
                `${shortWeekdayOf(day.date, locale)} ${dayMonthOf(day.date, locale)}`,
                day.qr,
                day.direct,
              )}
              placement="top"
            >
              <Box
                sx={{
                  flex: 1,
                  minWidth: 0,
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-end',
                }}
              >
                <Box
                  sx={{
                    height: height(day.direct),
                    bgcolor: 'dpp.chartBar',
                    borderRadius: radius,
                  }}
                />
                <Box
                  sx={{
                    height: height(day.qr),
                    bgcolor: 'dpp.chartHighlight',
                    borderRadius: day.direct > 0 ? 0 : radius,
                  }}
                />
              </Box>
            </Tooltip>
          ))}
        </Box>
        <span />
        <Box
          sx={{
            display: 'flex',
            gap: everyDay ? gap : 0,
            justifyContent: everyDay ? undefined : 'space-between',
            fontSize: 12,
            color: 'text.secondary',
          }}
        >
          {labels.map((label, index) => (
            <Box
              component="span"
              key={index}
              sx={{
                // Under its bar, centred even when wider than the bar.
                flex: everyDay ? 1 : undefined,
                minWidth: 0,
                display: 'flex',
                justifyContent: 'center',
                whiteSpace: 'nowrap',
                // The last label is today's.
                ...(index === labels.length - 1 && {
                  fontWeight: 600,
                  color: 'dpp.chartHighlightText',
                }),
              }}
            >
              {label}
            </Box>
          ))}
        </Box>
      </Box>

      <Box component="table" sx={visuallyHidden}>
        <caption>{words.perDay(title)}</caption>
        <thead>
          <tr>
            <th scope="col">{t.day}</th>
            <th scope="col">{words.qrScans}</th>
            <th scope="col">{words.directVisits}</th>
          </tr>
        </thead>
        <tbody>
          {daily.map((day) => (
            <tr key={day.date}>
              <th scope="row">{fmt.day(day.date)}</th>
              <td>{day.qr}</td>
              <td>{day.direct}</td>
            </tr>
          ))}
        </tbody>
      </Box>
    </Card>
  );
}

function Swatch({ color, label }: { color: string; label: string }) {
  return (
    <Box
      component="span"
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.5 }}
    >
      <Box
        component="span"
        sx={{ width: 10, height: 10, borderRadius: '2px', bgcolor: color }}
      />
      {label}
    </Box>
  );
}
