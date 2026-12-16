'use client';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useId } from 'react';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { useFormats, useMessages } from '@/i18n/I18nProvider';
import type { LatestScan } from '../api';

const COLUMNS = [
  { key: 'dateTime', width: '13%' },
  { key: 'product', width: '24%' },
  { key: 'source', width: '9%' },
  { key: 'country', width: '14%' },
  { key: 'browser', width: '15%' },
  { key: 'os', width: '13%' },
  { key: 'language', width: '12%' },
] as const;

/** The latest scans, newest first, with what each visitor's request told. */
export function LatestScans({
  scans,
  timeZone,
  product,
}: {
  scans: LatestScan[];
  /** The organization's: the times are written there. */
  timeZone: string;
  /** One product's scans: its name, in the title instead of a column. */
  product?: string;
}) {
  const headingId = useId();
  const t = useMessages();
  const words = t.insights.analytics;
  const fmt = useFormats();
  // The product column's header is the glossary's word; the rest are ours.
  const labels = { ...words.columns, product: t.common.product };
  const columns = product
    ? COLUMNS.filter((column) => column.key !== 'product')
    : COLUMNS;
  return (
    <Card
      component="section"
      aria-labelledby={headingId}
      sx={{ display: 'flex', flexDirection: 'column' }}
    >
      <Box
        sx={{
          px: 5,
          py: 4,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 3,
        }}
      >
        <Typography
          id={headingId}
          component="h2"
          sx={{ fontSize: 16, fontWeight: 600 }}
        >
          {product ? words.latestScansOf(product) : words.latestScans}
        </Typography>
        <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
          {words.countryNote}
        </Typography>
      </Box>
      {/* Holds the hidden "not known" labels, which are absolutely positioned. */}
      <Box sx={{ overflowX: 'auto', position: 'relative' }}>
        <Table aria-labelledby={headingId} sx={{ minWidth: 860 }}>
          <TableHead>
            <TableRow>
              {columns.map((column) => (
                <TableCell key={column.key} sx={{ width: column.width }}>
                  {labels[column.key]}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {scans.map((scan) => (
              <TableRow key={scan.id}>
                <TableCell>
                  <Typography variant="mono" sx={{ whiteSpace: 'nowrap' }}>
                    {fmt.scanTime(new Date(scan.occurredAt), timeZone)}
                  </Typography>
                </TableCell>
                {!product && <TableCell>{scan.product.name}</TableCell>}
                <TableCell>
                  <SourcePill source={scan.source} />
                </TableCell>
                <TableCell>
                  {scan.country ? fmt.country(scan.country) : <NotKnown />}
                </TableCell>
                <TableCell>
                  {withVersion(scan.browser, scan.browserVersion) ?? (
                    <NotKnown />
                  )}
                </TableCell>
                <TableCell>
                  {withVersion(scan.os, scan.osVersion) ?? <NotKnown />}
                </TableCell>
                <TableCell>
                  {scan.language ? (
                    <Typography variant="mono">{scan.language}</Typography>
                  ) : (
                    <NotKnown />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
      <Box
        sx={{
          px: 5,
          py: 3,
          borderTop: 1,
          borderColor: 'divider',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: 2,
          fontSize: 13,
          color: 'text.secondary',
        }}
      >
        <span>{words.latestCount(scans.length)}</span>
        <span>{t.insights.timesIn(fmt.timeZone(timeZone))}</span>
      </Box>
    </Card>
  );
}

/** "Mobile Safari 18", "iOS 18.2"; null when the name isn't known. */
function withVersion(name: string | null, version: string | null) {
  if (!name) return null;
  return version ? `${name} ${version}` : name;
}

function NotKnown() {
  const words = useMessages().insights.analytics;
  return (
    <Box component="span" sx={{ color: 'text.secondary' }}>
      <span aria-hidden>—</span>
      <Box component="span" sx={visuallyHidden}>
        {words.notKnown}
      </Box>
    </Box>
  );
}

/** QR filled, Direct outlined: the word says which, the style backs it up. */
function SourcePill({ source }: { source: LatestScan['source'] }) {
  const words = useMessages().insights.analytics;
  const qr = source === 'QR';
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        px: 2,
        py: '2px',
        borderRadius: '999px',
        fontSize: 12,
        lineHeight: '18px',
        ...(qr
          ? { bgcolor: 'dpp.neutral', color: 'text.primary', fontWeight: 600 }
          : {
              border: 1,
              borderColor: 'dpp.borderStrong',
              color: 'dpp.textBody',
              fontWeight: 500,
            }),
      }}
    >
      {qr ? words.qr : words.direct}
    </Box>
  );
}
