'use client';

import CloseOutlined from '@mui/icons-material/CloseOutlined';
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useId, useState } from 'react';
import type { Product } from '@/features/products/api';
import { useFormats, useLocale, useMessages } from '@/i18n/I18nProvider';
import { dayIn } from '@/lib/format/date';
import { type ProductHistoryEntry, useProductHistory } from '../api';
import { historyPhrase } from '../describe';
import { ChangeList } from './ChangeList';

const MONO = 'var(--font-mono), monospace';

interface ProductHistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  product: Pick<Product, 'id' | 'name' | 'updatedAt'>;
}

/**
 * The editor's History: who changed what on this product, newest first,
 * grouped by day in the organization's time zone, each change opening onto
 * its fields.
 */
export function ProductHistoryDrawer({
  open,
  onClose,
  product,
}: ProductHistoryDrawerProps) {
  const titleId = useId();
  const t = useMessages();
  const words = t.insights.audit;
  const fmt = useFormats();
  const history = useProductHistory(product);
  const timeZone = history.data?.timeZone;

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': titleId,
          sx: {
            width: 480,
            maxWidth: '100%',
            bgcolor: 'background.paper',
            borderLeft: 1,
            borderColor: 'divider',
            backgroundImage: 'none',
          },
        },
      }}
    >
      <Box
        sx={{
          p: 5,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 3,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Stack sx={{ gap: 1, minWidth: 0 }}>
          <Typography
            id={titleId}
            component="h2"
            sx={{ fontSize: 20, lineHeight: '28px', fontWeight: 600 }}
          >
            {words.historyTitle}
          </Typography>
          <Typography
            sx={{
              fontSize: 13,
              color: 'text.secondary',
              overflowWrap: 'anywhere',
            }}
          >
            {product.name}
            {timeZone && ` · ${words.historyTimes(fmt.timeZone(timeZone))}`}
          </Typography>
        </Stack>
        <IconButton
          aria-label={t.common.close}
          onClick={onClose}
          sx={{ width: 44, height: 44, flex: 'none' }}
        >
          <CloseOutlined />
        </IconButton>
      </Box>

      <Box sx={{ overflowY: 'auto', px: 5, py: 4 }}>
        {history.isPending ? (
          <Stack
            role="status"
            aria-busy="true"
            aria-label={words.loadingHistory}
            sx={{ gap: 5 }}
          >
            {[0, 1, 2, 3].map((row) => (
              <Stack key={row} sx={{ gap: 1.5 }}>
                <Skeleton variant="rounded" width={260} height={18} />
                <Skeleton variant="rounded" width={60} height={12} />
              </Stack>
            ))}
          </Stack>
        ) : history.isError ? (
          <Alert
            severity="error"
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => void history.refetch()}
              >
                {t.common.retry}
              </Button>
            }
          >
            {words.historyFailed}
          </Alert>
        ) : history.data.data.length === 0 ? (
          <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
            {words.noneRecorded}
          </Typography>
        ) : (
          <Stack sx={{ gap: 5 }}>
            {byDay(history.data.data, history.data.timeZone).map((group) => (
              <DayGroup
                key={group.day}
                day={group.day}
                today={group.day === dayIn(new Date(), history.data.timeZone)}
                entries={group.entries}
                timeZone={history.data.timeZone}
              />
            ))}
            {history.data.meta.total > history.data.data.length && (
              <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                {words.latestOf(
                  history.data.data.length,
                  history.data.meta.total,
                )}
              </Typography>
            )}
          </Stack>
        )}
      </Box>
    </Drawer>
  );
}

/** Entries (newest first) in runs of the same day, in `timeZone`. */
function byDay(entries: ProductHistoryEntry[], timeZone: string) {
  const groups: { day: string; entries: ProductHistoryEntry[] }[] = [];
  for (const entry of entries) {
    const day = dayIn(new Date(entry.at), timeZone);
    const last = groups.at(-1);
    if (last?.day === day) last.entries.push(entry);
    else groups.push({ day, entries: [entry] });
  }
  return groups;
}

function DayGroup({
  day,
  today,
  entries,
  timeZone,
}: {
  day: string;
  today: boolean;
  entries: ProductHistoryEntry[];
  timeZone: string;
}) {
  const headingId = useId();
  const words = useMessages().insights.audit;
  const fmt = useFormats();
  return (
    <Box component="section" aria-labelledby={headingId}>
      <Typography
        id={headingId}
        component="h3"
        sx={{
          fontSize: 12,
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '.04em',
          color: 'text.secondary',
          mb: 1,
        }}
      >
        {today ? words.todayOn(fmt.day(day)) : fmt.day(day)}
      </Typography>
      <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {entries.map((entry) => (
          <HistoryItem key={entry.id} entry={entry} timeZone={timeZone} />
        ))}
      </Box>
    </Box>
  );
}

function HistoryItem({
  entry,
  timeZone,
}: {
  entry: ProductHistoryEntry;
  timeZone: string;
}) {
  const words = useMessages().insights.audit;
  const fmt = useFormats();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const changesId = useId();
  const expandable = entry.changes.length > 0 || entry.requestId !== null;
  return (
    <Box
      component="li"
      sx={{
        position: 'relative',
        ml: '6px',
        py: 3,
        pl: 5,
        borderLeft: 2,
        borderColor: 'divider',
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        '&::before': {
          content: '""',
          position: 'absolute',
          left: -6,
          top: 16,
          width: 10,
          height: 10,
          borderRadius: '50%',
          border: 2,
          borderColor: 'text.primary',
          bgcolor: 'background.paper',
        },
      }}
    >
      <Typography sx={{ fontSize: 14, lineHeight: '20px' }}>
        <Box component="strong" sx={{ fontWeight: 600 }}>
          {entry.actor.name}
        </Box>{' '}
        {historyPhrase(entry, locale)}
      </Typography>
      <Box
        component="time"
        dateTime={entry.at}
        sx={{ fontFamily: MONO, fontSize: 12, color: 'text.secondary' }}
      >
        {fmt.timeIn(new Date(entry.at), timeZone)}
      </Box>
      {expandable && (
        <Box>
          <Button
            size="small"
            color="inherit"
            aria-expanded={open}
            aria-controls={open ? changesId : undefined}
            onClick={() => setOpen((current) => !current)}
            endIcon={
              <ExpandMoreOutlined
                sx={{
                  transform: open ? 'rotate(180deg)' : undefined,
                  transition: 'transform 120ms',
                }}
              />
            }
            sx={{ minHeight: 32, px: 1.5, ml: -1.5, fontSize: 12 }}
          >
            {open ? words.hideChanges : words.showChanges}
          </Button>
        </Box>
      )}
      {expandable && open && (
        <Box
          id={changesId}
          sx={{
            px: 3.5,
            py: 3,
            borderRadius: '8px',
            border: 1,
            borderColor: 'divider',
            bgcolor: 'dpp.surfaceMuted',
          }}
        >
          <ChangeList changes={entry.changes} requestId={entry.requestId} />
        </Box>
      )}
    </Box>
  );
}
