'use client';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import OutlinedInput from '@mui/material/OutlinedInput';
import Select from '@mui/material/Select';
import type { SxProps, Theme } from '@mui/material/styles';
import type { components } from '@/lib/api/schema';
import { formatNumber } from '@/lib/format/number';
import { PAGE_SIZES } from '@/lib/search/list-params';

export type PageMeta = components['schemas']['PageMeta'];

interface PaginationProps {
  meta: PageMeta;
  onPage: (page: number) => void;
  onPageSize: (pageSize: number) => void;
  sx?: SxProps<Theme>;
}

/** "1–25 of 33", the rows per page, and Previous / Next. */
export function Pagination({ meta, onPage, onPageSize, sx }: PaginationProps) {
  const first = meta.total === 0 ? 0 : (meta.page - 1) * meta.pageSize + 1;
  const last = Math.min(meta.page * meta.pageSize, meta.total);
  return (
    <Box
      component="nav"
      aria-label="Pagination"
      sx={[
        {
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 3,
          fontSize: 14,
          color: 'text.secondary',
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <span>
        {formatNumber(first)}–{formatNumber(last)} of {formatNumber(meta.total)}
      </span>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box
          component="label"
          sx={{ display: 'flex', alignItems: 'center', gap: 2 }}
        >
          Rows per page
          <Select
            native
            value={meta.pageSize}
            onChange={(event) => onPageSize(Number(event.target.value))}
            input={<OutlinedInput />}
            sx={{
              minHeight: 40,
              fontSize: 14,
              '& select.MuiOutlinedInput-input': { height: 40, py: 0 },
            }}
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </Select>
        </Box>
        <Button
          variant="outlined"
          color="inherit"
          disabled={meta.page <= 1}
          onClick={() => onPage(meta.page - 1)}
          sx={{ minHeight: 40 }}
        >
          Previous
        </Button>
        <Button
          variant="outlined"
          color="inherit"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPage(meta.page + 1)}
          sx={{ minHeight: 40 }}
        >
          Next
        </Button>
      </Box>
    </Box>
  );
}
