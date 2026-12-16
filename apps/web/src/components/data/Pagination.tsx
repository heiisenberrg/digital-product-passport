'use client';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import OutlinedInput from '@mui/material/OutlinedInput';
import Select from '@mui/material/Select';
import type { SxProps, Theme } from '@mui/material/styles';
import { useFormats, useMessages } from '@/i18n/I18nProvider';
import type { components } from '@/lib/api/schema';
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
  const t = useMessages();
  const fmt = useFormats();
  const first = meta.total === 0 ? 0 : (meta.page - 1) * meta.pageSize + 1;
  const last = Math.min(meta.page * meta.pageSize, meta.total);
  return (
    <Box
      component="nav"
      aria-label={t.shell.pagination.label}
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
        {t.shell.pagination.range(
          fmt.number(first),
          fmt.number(last),
          fmt.number(meta.total),
        )}
      </span>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box
          component="label"
          sx={{ display: 'flex', alignItems: 'center', gap: 2 }}
        >
          {t.shell.pagination.rowsPerPage}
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
          {t.shell.pagination.previous}
        </Button>
        <Button
          variant="outlined"
          color="inherit"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPage(meta.page + 1)}
          sx={{ minHeight: 40 }}
        >
          {t.shell.pagination.next}
        </Button>
      </Box>
    </Box>
  );
}
