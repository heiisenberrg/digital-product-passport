'use client';

import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Link from '@mui/material/Link';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { useId } from 'react';
import { initials } from '@/features/auth/session';
import { useFormats, useLocale, useMessages } from '@/i18n/I18nProvider';
import { type AuditLogEntry, useAuditLog } from '../api';
import { activity, entityHref } from '../describe';

const LATEST = { page: 1, pageSize: 5, changesOnly: 'true' } as const;

/**
 * The dashboard's "Recent activity", for administrators: the five latest
 * changes in the back office (sign-ins are in the audit log only), each naming
 * who did what to which, and the way to the whole audit log.
 */
export function RecentActivity() {
  const titleId = useId();
  const t = useMessages();
  const words = t.insights.audit;
  const log = useAuditLog(LATEST);

  return (
    <Card
      component="section"
      aria-labelledby={titleId}
      sx={{
        flex: '2 1 520px',
        minWidth: 0,
        py: 5,
        px: 6,
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          gap: 2,
        }}
      >
        <Typography
          id={titleId}
          component="h2"
          sx={{ fontSize: 16, lineHeight: '24px', fontWeight: 600 }}
        >
          {words.recentActivity}
        </Typography>
        <Link
          component={NextLink}
          href="/organization/audit-log"
          aria-label={words.viewAllActivity}
          sx={{ fontSize: 13, fontWeight: 600, color: 'text.primary' }}
        >
          {t.insights.viewAll}
        </Link>
      </Box>

      {log.isPending ? (
        <Box role="status" aria-label={words.loadingRecent}>
          {[0, 1, 2, 3, 4].map((row) => (
            <Box
              key={row}
              sx={{ display: 'flex', gap: 3, alignItems: 'center', py: 3 }}
            >
              <Skeleton variant="circular" width={32} height={32} />
              <Box sx={{ flex: 1 }}>
                <Skeleton variant="rounded" height={14} width="70%" />
                <Skeleton
                  variant="rounded"
                  height={12}
                  width={120}
                  sx={{ mt: 1 }}
                />
              </Box>
            </Box>
          ))}
        </Box>
      ) : log.isError ? (
        <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
          {words.recentFailed}{' '}
          <Button
            variant="text"
            color="inherit"
            size="small"
            onClick={() => void log.refetch()}
            sx={{ minWidth: 0, p: 0, fontSize: 14, verticalAlign: 'baseline' }}
          >
            {t.common.retry}
          </Button>
        </Typography>
      ) : log.data.data.length === 0 ? (
        <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
          {words.noRecent}
        </Typography>
      ) : (
        <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none' }}>
          {log.data.data.map((entry) => (
            <ActivityRow
              key={entry.id}
              entry={entry}
              timeZone={log.data.timeZone}
            />
          ))}
        </Box>
      )}
    </Card>
  );
}

function ActivityRow({
  entry,
  timeZone,
}: {
  entry: AuditLogEntry;
  timeZone: string;
}) {
  const fmt = useFormats();
  const locale = useLocale();
  const { lead, entity, after } = activity(entry, locale);
  return (
    <Box
      component="li"
      sx={{
        display: 'flex',
        gap: 3,
        alignItems: 'flex-start',
        py: 3,
        '& + &': { borderTop: 1, borderColor: 'dpp.separator' },
      }}
    >
      <Avatar
        aria-hidden
        sx={{
          width: 32,
          height: 32,
          fontSize: 12,
          fontWeight: 600,
          bgcolor: 'dpp.neutral',
          color: 'text.primary',
          flex: 'none',
        }}
      >
        {initials(entry.actor.name)}
      </Avatar>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: 14, lineHeight: '20px' }}>
          <Box component="strong" sx={{ fontWeight: 600 }}>
            {entry.actor.name}
          </Box>{' '}
          {lead}
          {entity && (
            <>
              {' '}
              <Link
                component={NextLink}
                href={entityHref(entry)}
                sx={{ color: 'text.primary', fontWeight: 500 }}
              >
                {entry.entity.name}
              </Link>
            </>
          )}
          {after}
        </Typography>
        <Box
          component="time"
          dateTime={entry.at}
          sx={{ display: 'block', fontSize: 12, color: 'text.secondary' }}
        >
          {fmt.dateTimeIn(new Date(entry.at), timeZone)}
        </Box>
      </Box>
    </Box>
  );
}
