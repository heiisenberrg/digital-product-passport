'use client';

import ChevronRightOutlined from '@mui/icons-material/ChevronRightOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import OutlinedInput from '@mui/material/OutlinedInput';
import Select from '@mui/material/Select';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { Fragment, type ReactNode, useId, useState } from 'react';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { Pagination } from '@/components/data/Pagination';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PageHeader } from '@/components/layout/PageHeader';
import { useOrganization } from '@/features/organization/api';
import { OrganizationTabs } from '@/features/organization/components/OrganizationTabs';
import { useUsers } from '@/features/users/api';
import { ApiError } from '@/lib/api/client';
import { formatDateTimeIn, formatTimeZone } from '@/lib/format/date';
import {
  oneOf,
  type Params,
  pageFrom,
  pageSizeFrom,
  queryOf,
} from '@/lib/search/list-params';
import { useUrlState } from '@/lib/search/useUrlState';
import {
  ACTION_TYPES,
  type AuditLogEntry,
  type AuditLogFilters,
  useAuditLog,
} from '../api';
import { actionSummary, entityHref } from '../describe';
import { ChangeList } from './ChangeList';

const MONO = 'var(--font-mono), monospace';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const BACKWARDS = 'Choose an end date on or after the start date.';

/** ?user=&type=&from=&to=&page=&rows= → the log's filters. */
function readFilters(params: Params): AuditLogFilters {
  const user = params.get('user');
  const from = params.get('from');
  const to = params.get('to');
  return {
    userId: user && UUID.test(user) ? user : undefined,
    type: oneOf(
      params.get('type'),
      ACTION_TYPES.map((type) => type.value),
    ),
    from: from && DAY.test(from) ? from : undefined,
    to: to && DAY.test(to) ? to : undefined,
    page: pageFrom(params),
    pageSize: pageSizeFrom(params),
  };
}

function writeFilters(filters: AuditLogFilters): URLSearchParams {
  return queryOf({
    user: filters.userId,
    type: filters.type,
    from: filters.from,
    to: filters.to,
    page: filters.page,
    rows: filters.pageSize,
  });
}

/**
 * Organization › Audit log, for administrators: every change in the back
 * office, newest first, filtered by person, kind of change and days (the
 * organization's), each row opening onto the fields it changed.
 */
export function AuditLogView() {
  const organization = useOrganization();
  const [filters, setFilters] = useUrlState(readFilters, writeFilters);
  const backwards = Boolean(
    filters.from && filters.to && filters.from > filters.to,
  );
  const log = useAuditLog(filters, { enabled: !backwards });
  const timeZone = log.data?.timeZone ?? organization.data?.timezone;
  const filtered = Boolean(
    filters.userId || filters.type || filters.from || filters.to,
  );
  const headingId = useId();

  const change = (next: Partial<AuditLogFilters>) =>
    setFilters({ ...filters, ...next, page: 1 });

  return (
    <Stack sx={{ gap: 5 }}>
      <PageHeader
        title="Organization"
        subtitle={
          organization.data ? (
            `${organization.data.name} · visible to administrators only`
          ) : (
            <Skeleton width={280} />
          )
        }
      />
      <OrganizationTabs current="audit-log" />
      <Card
        component="section"
        aria-labelledby={headingId}
        sx={{ p: 6, display: 'flex', flexDirection: 'column', gap: 4.5 }}
      >
        <Stack sx={{ gap: 1.5 }}>
          <Typography
            id={headingId}
            component="h2"
            sx={{ fontSize: 17, fontWeight: 600 }}
          >
            Audit log
          </Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            Every change in the back office.
            {timeZone && ` Times in ${formatTimeZone(timeZone)}.`}
          </Typography>
        </Stack>
        <Filters filters={filters} backwards={backwards} onChange={change} />
      </Card>

      {backwards ? null : log.isError ? (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => void log.refetch()}
            >
              Try again
            </Button>
          }
        >
          Couldn’t load the audit log.
          {log.error instanceof ApiError &&
            log.error.body.requestId &&
            ` Reference ${log.error.body.requestId}.`}
        </Alert>
      ) : !log.data || !timeZone ? (
        <AuditLogSkeleton />
      ) : log.data.meta.total === 0 ? (
        <EmptyState
          icon={HistoryOutlined}
          title={filtered ? 'No changes match' : 'No changes yet'}
          action={
            filtered && (
              <Button
                variant="outlined"
                color="inherit"
                onClick={() =>
                  setFilters({ page: 1, pageSize: filters.pageSize })
                }
              >
                Clear filters
              </Button>
            )
          }
        >
          {filtered
            ? 'Nothing was changed by this person, of this kind or on these days.'
            : 'Every change made in the back office will be listed here.'}
        </EmptyState>
      ) : (
        <Stack
          aria-busy={log.isPlaceholderData}
          sx={{
            gap: 4,
            opacity: log.isPlaceholderData ? 0.6 : 1,
            transition: 'opacity 120ms',
          }}
        >
          <LogTable entries={log.data.data} timeZone={timeZone} />
          <Pagination
            meta={log.data.meta}
            onPage={(page) => setFilters({ ...filters, page })}
            onPageSize={(pageSize) => change({ pageSize })}
          />
        </Stack>
      )}
    </Stack>
  );
}

function Filters({
  filters,
  backwards,
  onChange,
}: {
  filters: AuditLogFilters;
  backwards: boolean;
  onChange: (next: Partial<AuditLogFilters>) => void;
}) {
  const users = useUsers();
  const uid = useId();
  const ids = {
    user: `${uid}-user`,
    type: `${uid}-type`,
    range: `${uid}-range`,
    error: `${uid}-error`,
  };
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 3,
        alignItems: 'flex-start',
      }}
    >
      <Field id={ids.user} label="User">
        <Select
          native
          value={filters.userId ?? ''}
          onChange={(event) =>
            onChange({ userId: event.target.value || undefined })
          }
          input={<OutlinedInput />}
          inputProps={{ id: ids.user }}
          sx={{ ...SELECT, width: 200 }}
        >
          <option value="">All users</option>
          {/* A link to someone not listed (yet) still says who is filtered. */}
          {filters.userId &&
            users.data &&
            !users.data.some((user) => user.id === filters.userId) && (
              <option value={filters.userId}>Another user</option>
            )}
          {(users.data ?? []).map((user) => (
            <option key={user.id} value={user.id}>
              {user.isActive ? user.name : `${user.name} (deactivated)`}
            </option>
          ))}
        </Select>
      </Field>
      <Field id={ids.type} label="Action type">
        <Select
          native
          value={filters.type ?? ''}
          onChange={(event) =>
            onChange({
              type: ACTION_TYPES.find(
                (type) => type.value === event.target.value,
              )?.value,
            })
          }
          input={<OutlinedInput />}
          inputProps={{ id: ids.type }}
          sx={{ ...SELECT, width: 200 }}
        >
          <option value="">All actions</option>
          {ACTION_TYPES.map((type) => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))}
        </Select>
      </Field>
      <Box
        role="group"
        aria-labelledby={ids.range}
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
          maxWidth: '100%',
        }}
      >
        <Box id={ids.range} component="span" sx={LABEL}>
          Date range
        </Box>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
          <OutlinedInput
            type="date"
            value={filters.from ?? ''}
            onChange={(event) =>
              onChange({ from: event.target.value || undefined })
            }
            inputProps={{ 'aria-label': 'From' }}
            sx={{ flex: '0 1 170px', minWidth: 0 }}
          />
          <span aria-hidden="true">–</span>
          <OutlinedInput
            type="date"
            value={filters.to ?? ''}
            onChange={(event) =>
              onChange({ to: event.target.value || undefined })
            }
            error={backwards}
            inputProps={{
              'aria-label': 'To',
              'aria-invalid': backwards || undefined,
              'aria-describedby': backwards ? ids.error : undefined,
            }}
            sx={{ flex: '0 1 170px', minWidth: 0 }}
          />
        </Box>
        {backwards && (
          <Typography
            id={ids.error}
            role="alert"
            sx={{ fontSize: 13, color: 'error.main' }}
          >
            {BACKWARDS}
          </Typography>
        )}
      </Box>
    </Box>
  );
}

const LABEL = { fontSize: 14, fontWeight: 500, color: 'text.primary' } as const;
const SELECT = { fontSize: 14 } as const;

function Field({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box component="label" htmlFor={id} sx={LABEL}>
        {label}
      </Box>
      {children}
    </Box>
  );
}

function LogTable({
  entries,
  timeZone,
}: {
  entries: AuditLogEntry[];
  timeZone: string;
}) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    // Positioned, so the visually hidden labels stay inside the scrolled card.
    <Card sx={{ overflowX: 'auto', position: 'relative' }}>
      <Table sx={{ minWidth: 900 }}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: '5%' }}>
              <Box component="span" sx={visuallyHidden}>
                Changes
              </Box>
            </TableCell>
            <TableCell sx={{ width: '18%' }}>Time</TableCell>
            <TableCell sx={{ width: '14%' }}>User</TableCell>
            <TableCell sx={{ width: '29%' }}>Action</TableCell>
            <TableCell sx={{ width: '20%' }}>What it changed</TableCell>
            <TableCell sx={{ width: '14%' }}>IP address</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {entries.map((entry) => (
            <LogRow
              key={entry.id}
              entry={entry}
              timeZone={timeZone}
              expanded={open.has(entry.id)}
              onToggle={() => toggle(entry.id)}
            />
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

function LogRow({
  entry,
  timeZone,
  expanded,
  onToggle,
}: {
  entry: AuditLogEntry;
  timeZone: string;
  expanded: boolean;
  onToggle: () => void;
}) {
  const detailsId = useId();
  const summary = actionSummary(entry);
  const expandable = entry.changes.length > 0 || entry.requestId !== null;
  const open = expandable && expanded;
  const cell = open ? { borderBottom: 0 } : undefined;
  return (
    <Fragment>
      <TableRow sx={open ? { bgcolor: 'dpp.surfaceMuted' } : undefined}>
        <TableCell sx={{ ...cell, py: 1.5 }}>
          {expandable && (
            <IconButton
              aria-label={`Show changes: ${summary}`}
              aria-expanded={open}
              aria-controls={open ? detailsId : undefined}
              onClick={onToggle}
              sx={{ width: 36, height: 36, borderRadius: '8px' }}
            >
              <ChevronRightOutlined
                sx={{
                  fontSize: 18,
                  transform: open ? 'rotate(90deg)' : undefined,
                  transition: 'transform 120ms',
                }}
              />
            </IconButton>
          )}
        </TableCell>
        <TableCell sx={cell}>
          <Box
            component="time"
            dateTime={entry.at}
            sx={{ fontFamily: MONO, fontSize: 13, whiteSpace: 'nowrap' }}
          >
            {formatDateTimeIn(new Date(entry.at), timeZone)}
          </Box>
        </TableCell>
        <TableCell sx={cell}>{entry.actor.name}</TableCell>
        <TableCell sx={{ ...cell, fontWeight: 500 }}>{summary}</TableCell>
        <TableCell sx={cell}>
          <Link
            component={NextLink}
            href={entityHref(entry)}
            sx={{ color: 'text.primary', fontWeight: 500 }}
          >
            {entry.entity.name}
          </Link>
          {entry.entity.deleted && (
            <Box
              component="span"
              sx={{ display: 'block', fontSize: 12, color: 'text.secondary' }}
            >
              Deleted since
            </Box>
          )}
        </TableCell>
        <TableCell sx={cell}>
          {entry.ipAddress ? (
            <Box component="span" sx={{ fontFamily: MONO, fontSize: 13 }}>
              {entry.ipAddress}
            </Box>
          ) : (
            <Box component="span" sx={{ color: 'text.secondary' }}>
              <span aria-hidden="true">—</span>
              <Box component="span" sx={visuallyHidden}>
                Not recorded
              </Box>
            </Box>
          )}
        </TableCell>
      </TableRow>
      {open && (
        <TableRow id={detailsId} sx={{ bgcolor: 'dpp.surfaceMuted' }}>
          <TableCell sx={{ pt: 0 }} />
          <TableCell colSpan={5} sx={{ pt: 0, pb: 4, pr: 4 }}>
            <Box
              sx={{
                px: 4,
                py: 3.5,
                borderRadius: '8px',
                border: 1,
                borderColor: 'divider',
                bgcolor: 'background.paper',
              }}
            >
              <ChangeList
                changes={entry.changes}
                requestId={entry.requestId}
                heading
              />
            </Box>
          </TableCell>
        </TableRow>
      )}
    </Fragment>
  );
}

/** Placeholder rows while the log loads. */
export function AuditLogSkeleton() {
  return (
    <Card
      role="status"
      aria-busy="true"
      aria-label="Loading the audit log"
      sx={{ p: 4, display: 'grid', gap: 3 }}
    >
      {[0, 1, 2, 3, 4, 5].map((row) => (
        <Skeleton key={row} variant="rounded" height={36} />
      ))}
    </Card>
  );
}
