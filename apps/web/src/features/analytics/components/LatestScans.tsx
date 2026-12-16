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
import { formatScanTime, formatTimeZone } from '@/lib/format/date';
import { countOf } from '@/lib/format/number';
import type { LatestScan } from '../api';

const COLUMNS = [
  { label: 'Date & time', width: '13%' },
  { label: 'Product', width: '24%' },
  { label: 'Source', width: '9%' },
  { label: 'Country', width: '14%' },
  { label: 'Browser', width: '15%' },
  { label: 'OS', width: '13%' },
  { label: 'Language', width: '12%' },
];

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
  const columns = product
    ? COLUMNS.filter((column) => column.label !== 'Product')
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
          {product ? `Latest scans · ${product}` : 'Latest scans'}
        </Typography>
        <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
          Country is approximated from headers and browser language
        </Typography>
      </Box>
      {/* Holds the hidden "not known" labels, which are absolutely positioned. */}
      <Box sx={{ overflowX: 'auto', position: 'relative' }}>
        <Table aria-labelledby={headingId} sx={{ minWidth: 860 }}>
          <TableHead>
            <TableRow>
              {columns.map((column) => (
                <TableCell key={column.label} sx={{ width: column.width }}>
                  {column.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {scans.map((scan) => (
              <TableRow key={scan.id}>
                <TableCell>
                  <Typography variant="mono" sx={{ whiteSpace: 'nowrap' }}>
                    {formatScanTime(new Date(scan.occurredAt), timeZone)}
                  </Typography>
                </TableCell>
                {!product && <TableCell>{scan.product.name}</TableCell>}
                <TableCell>
                  <SourcePill source={scan.source} />
                </TableCell>
                <TableCell>{scan.country?.name ?? <NotKnown />}</TableCell>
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
        <span>Latest {countOf(scans.length, 'scan')}</span>
        <span>Times in {formatTimeZone(timeZone)}</span>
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
  return (
    <Box component="span" sx={{ color: 'text.secondary' }}>
      <span aria-hidden>—</span>
      <Box component="span" sx={visuallyHidden}>
        Not known
      </Box>
    </Box>
  );
}

/** QR filled, Direct outlined: the word says which, the style backs it up. */
function SourcePill({ source }: { source: LatestScan['source'] }) {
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
      {qr ? 'QR' : 'Direct'}
    </Box>
  );
}
