'use client';

import AddOutlined from '@mui/icons-material/AddOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import IconButton from '@mui/material/IconButton';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { type ReactNode, useCallback, useState } from 'react';
import { StatusPill } from '@/components/feedback/StatusPill';
import { useToast } from '@/components/feedback/Toaster';
import { PageHeader } from '@/components/layout/PageHeader';
import { Highlight } from '@/components/search/Highlight';
import { SearchField } from '@/components/search/SearchField';
import { initials, useCurrentUser } from '@/features/auth/session';
import { useFormats, useMessages } from '@/i18n/I18nProvider';
import type { Messages } from '@/i18n/messages';
import { ApiError } from '@/lib/api/client';
import { type Params, queryOf, searchFrom } from '@/lib/search/list-params';
import { useSearchText } from '@/lib/search/useSearchText';
import { useUrlState } from '@/lib/search/useUrlState';
import { type User, useUpdateUser, useUsers } from '../api';
import { CreateUserDialog } from './CreateUserDialog';
import {
  CantDeactivateDialog,
  DeactivateUserDialog,
} from './DeactivateUserDialog';
import { EditUserDialog } from './EditUserDialog';
import { roleName } from './RoleField';

/** Why someone can't be deactivated: a rule's key, worded when shown. */
type BlockedReason = 'lastAdminDeactivate' | 'ownAccountActive';

type DialogState = { key: number; open: boolean } & (
  | { kind: 'create' }
  | { kind: 'edit' | 'deactivate'; user: User }
  | { kind: 'blocked'; user: User; reason: BlockedReason }
);
type DialogRequest =
  | { kind: 'create' }
  | { kind: 'edit' | 'deactivate'; user: User }
  | { kind: 'blocked'; user: User; reason: BlockedReason };

const ROW_ACTION = { minHeight: 36, px: 4, fontSize: 13 } as const;
const COLUMNS = [
  { key: 'name', width: '22%' },
  { key: 'email', width: '26%' },
  { key: 'role', width: '13%' },
  { key: 'status', width: '12%' },
  { key: 'lastSignIn', width: '13%' },
] as const;

/** ?q= → the search. */
function readSearch(params: Params): string {
  return searchFrom(params);
}

function writeSearch(q: string): URLSearchParams {
  return queryOf({ q });
}

/**
 * The Users page: everyone in the organization, and the dialogs that change
 * them. The search lives in the address bar, so it survives a reload; the
 * list isn't paged, as an organization has tens of people and the page needs
 * them all for its summary and the last-administrator rule. Reads the URL:
 * render inside <Suspense>.
 */
export function UsersView() {
  const t = useMessages();
  const words = t.admin.users;
  // Everyone, for the summary and the last-administrator rule; and, while
  // searching, the people who match.
  const users = useUsers();
  const [q, setQ] = useUrlState(readSearch, writeSearch);
  // Typing replaces the history entry instead of adding one per word.
  const search = useCallback((next: string) => setQ(next, 'replace'), [setQ]);
  const [text, setText] = useSearchText(q, search);
  const matching = useUsers(q, { enabled: q !== '' });
  const me = useCurrentUser().data;
  const toast = useToast();
  const reactivate = useUpdateUser();
  const [dialog, setDialog] = useState<DialogState | null>(null);

  // Each opening mounts a fresh dialog (new key), so no input or error lingers.
  // Closing only flips `open`: the content stays while the dialog fades out.
  const openDialog = (request: DialogRequest) =>
    setDialog((current) => ({
      ...request,
      key: (current?.key ?? 0) + 1,
      open: true,
    }));
  const closeDialog = () =>
    setDialog((current) => current && { ...current, open: false });

  const all = users.data ?? [];
  const failure = users.error ?? matching.error;
  // Until a search's first answer arrives, everyone shows, dimmed.
  const listed = q ? (matching.data ?? all) : all;
  const searching = q !== '' && (!matching.data || matching.isPlaceholderData);
  // You first, then the API's order: active users by name, then deactivated ones.
  const rows = [
    ...listed.filter((user) => user.id === me?.id),
    ...listed.filter((user) => user.id !== me?.id),
  ];
  const activeAdmins = all.filter(
    (user) => user.role === 'ADMIN' && user.isActive,
  ).length;
  const isLastAdmin = (user: User) =>
    user.role === 'ADMIN' && user.isActive && activeAdmins <= 1;

  const onDeactivate = (user: User) => {
    if (isLastAdmin(user)) {
      openDialog({ kind: 'blocked', user, reason: 'lastAdminDeactivate' });
    } else if (user.id === me?.id) {
      openDialog({ kind: 'blocked', user, reason: 'ownAccountActive' });
    } else {
      openDialog({ kind: 'deactivate', user });
    }
  };

  // Immediate, as designed. The button stays enabled (a disabled button would
  // drop keyboard focus); a second click while the first is out is ignored.
  const onReactivate = (user: User) => {
    if (reactivate.isPending) return;
    reactivate.mutate(
      { id: user.id, isActive: true },
      {
        onSuccess: () => toast.success(words.reactivated(user.name)),
        onError: (error) => toast.error(error),
      },
    );
  };

  const createButton = (
    <Button
      color="primary"
      startIcon={<AddOutlined />}
      onClick={() => openDialog({ kind: 'create' })}
    >
      {words.createUser}
    </Button>
  );

  return (
    <Stack sx={{ gap: 5 }}>
      <PageHeader
        title={t.common.users}
        subtitle={
          users.data ? (
            `${summary(all, t)} · ${t.admin.adminOnly}`
          ) : (
            <Skeleton width={360} />
          )
        }
        actions={
          <>
            <SearchField
              label={words.searchLabel}
              placeholder={words.searchPlaceholder}
              value={text}
              onChange={setText}
              sx={{ width: { xs: '100%', sm: 260 } }}
            />
            {createButton}
          </>
        }
      />

      {users.isError || matching.isError ? (
        <Alert
          severity="error"
          action={
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              onClick={() =>
                users.isError ? users.refetch() : matching.refetch()
              }
            >
              {t.common.retry}
            </Button>
          }
        >
          {words.loadFailed}
          {failure instanceof ApiError &&
            ` ${t.admin.reference(failure.body.requestId)}`}
        </Alert>
      ) : (
        <Card
          sx={{
            overflowX: 'auto',
            opacity: searching ? 0.6 : 1,
            transition: 'opacity 120ms',
          }}
        >
          <Table
            sx={{ minWidth: 900 }}
            aria-busy={users.isPending || searching || undefined}
            aria-label={users.isPending ? words.loading : undefined}
          >
            <TableHead>
              <TableRow>
                {COLUMNS.map((column) => (
                  <TableCell key={column.key} sx={{ width: column.width }}>
                    {words.columns[column.key]}
                  </TableCell>
                ))}
                <TableCell align="right">{t.admin.actions}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {users.isPending
                ? [140, 120, 160, 110].map((width) => (
                    <SkeletonRow key={width} width={width} />
                  ))
                : rows.length === 0 && q
                  ? [
                      <NoOneMatches
                        key="none"
                        q={q}
                        onClear={() => setText('')}
                      />,
                    ]
                  : rows.map((user) => (
                      <UserRow
                        key={user.id}
                        user={user}
                        query={q}
                        isMe={user.id === me?.id}
                        onEdit={() => openDialog({ kind: 'edit', user })}
                        onDeactivate={() => onDeactivate(user)}
                        onReactivate={() => onReactivate(user)}
                      />
                    ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {dialog?.kind === 'create' && (
        <CreateUserDialog
          key={dialog.key}
          open={dialog.open}
          onClose={closeDialog}
        />
      )}
      {dialog?.kind === 'edit' && me && (
        <EditUserDialog
          key={dialog.key}
          open={dialog.open}
          onClose={closeDialog}
          user={dialog.user}
          meId={me.id}
          activeAdmins={activeAdmins}
        />
      )}
      {dialog?.kind === 'deactivate' && (
        <DeactivateUserDialog
          key={dialog.key}
          open={dialog.open}
          onClose={closeDialog}
          user={dialog.user}
        />
      )}
      {dialog?.kind === 'blocked' && (
        <CantDeactivateDialog
          key={dialog.key}
          open={dialog.open}
          onClose={closeDialog}
          user={dialog.user}
          reason={words.rules[dialog.reason]}
        />
      )}
    </Stack>
  );
}

function UserRow({
  user,
  query,
  isMe,
  onEdit,
  onDeactivate,
  onReactivate,
}: {
  user: User;
  /** The search, highlighted where it matches. */
  query: string;
  isMe: boolean;
  onEdit: () => void;
  onDeactivate: () => void;
  onReactivate: () => void;
}) {
  const t = useMessages();
  const fmt = useFormats();
  const words = t.admin.users;
  const muted = !user.isActive;
  return (
    <TableRow>
      <TableCell component="th" scope="row">
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 3 }}>
          <Avatar
            aria-hidden
            sx={{
              width: 36,
              height: 36,
              fontSize: 13,
              fontWeight: 600,
              ...avatarColours(user, isMe),
            }}
          >
            {initials(user.name)}
          </Avatar>
          <Box
            component="span"
            sx={{
              fontWeight: 600,
              color: muted ? 'text.secondary' : 'text.primary',
              overflowWrap: 'anywhere',
            }}
          >
            <Highlight text={user.name} query={query} />
            {isMe && (
              <Box
                component="span"
                sx={{ fontWeight: 400, color: 'text.secondary' }}
              >
                {' '}
                {words.you}
              </Box>
            )}
          </Box>
        </Box>
      </TableCell>
      <TableCell sx={{ color: 'dpp.textBody', whiteSpace: 'nowrap' }}>
        <Highlight text={user.email} query={query} />
      </TableCell>
      <TableCell>
        <Chip tone={user.role === 'ADMIN' ? 'admin' : 'editor'}>
          {roleName(t, user.role)}
        </Chip>
      </TableCell>
      <TableCell>
        {user.isActive ? (
          <StatusPill tone="neutral">{words.active}</StatusPill>
        ) : (
          <Chip tone="deactivated">{words.deactivated}</Chip>
        )}
      </TableCell>
      <TableCell
        sx={{
          whiteSpace: 'nowrap',
          color: muted || !user.lastLoginAt ? 'text.secondary' : undefined,
        }}
      >
        {isMe
          ? words.now
          : user.lastLoginAt
            ? fmt.signIn(new Date(user.lastLoginAt))
            : words.never}
      </TableCell>
      <TableCell align="right">
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.5 }}>
          <IconButton aria-label={words.editUser(user.name)} onClick={onEdit}>
            <EditOutlined sx={{ fontSize: 18 }} />
          </IconButton>
          {/* One button that changes its label, so keyboard focus stays on it
              when the row moves between the active and deactivated users. */}
          <Button
            variant="outlined"
            color={user.isActive ? 'error' : 'inherit'}
            aria-label={
              user.isActive
                ? words.deactivateUser(user.name)
                : words.reactivateUser(user.name)
            }
            onClick={user.isActive ? onDeactivate : onReactivate}
            sx={ROW_ACTION}
          >
            {user.isActive ? words.deactivate : words.reactivate}
          </Button>
        </Box>
      </TableCell>
    </TableRow>
  );
}

const CHIP_TONES = {
  admin: { bgcolor: 'inverse.main', color: 'inverse.contrastText' },
  editor: { bgcolor: 'dpp.neutral', color: 'text.primary' },
  deactivated: {
    bgcolor: 'dpp.deactivatedBg',
    color: 'text.secondary',
    border: 1,
    borderColor: 'dpp.borderStrong',
  },
} as const;

/** The design's 12px chip, without a dot: roles and "Deactivated". */
function Chip({
  tone,
  children,
}: {
  tone: keyof typeof CHIP_TONES;
  children: ReactNode;
}) {
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        px: '10px',
        py: '3px',
        borderRadius: '999px',
        fontSize: 12,
        fontWeight: 600,
        lineHeight: '18px',
        whiteSpace: 'nowrap',
        ...CHIP_TONES[tone],
      }}
    >
      {children}
    </Box>
  );
}

/**
 * You in neutral grey, deactivated users muted, and everyone else blue or
 * amber, picked from their id so a person keeps their colour.
 */
function avatarColours(user: User, isMe: boolean) {
  if (!user.isActive) {
    return { bgcolor: 'dpp.neutral', color: 'text.secondary' };
  }
  if (isMe) return { bgcolor: 'dpp.neutral', color: 'text.primary' };
  const sum = [...user.id].reduce((total, c) => total + c.charCodeAt(0), 0);
  return sum % 2 === 0
    ? { bgcolor: 'dpp.blueTint', color: 'dpp.blueTintText' }
    : { bgcolor: 'dpp.draftBg', color: 'dpp.draftText' };
}

/** A search that finds no one: what was asked, and the way back. */
/** What the page shows while it waits to read its address (the page's Suspense). */
export function UsersSkeleton() {
  const t = useMessages();
  return (
    <Stack sx={{ gap: 5 }}>
      <PageHeader title={t.common.users} subtitle={<Skeleton width={360} />} />
      <Card sx={{ overflowX: 'auto' }}>
        <Table
          sx={{ minWidth: 900 }}
          aria-busy
          aria-label={t.admin.users.loading}
        >
          <TableBody>
            {[140, 120, 160, 110].map((width) => (
              <SkeletonRow key={width} width={width} />
            ))}
          </TableBody>
        </Table>
      </Card>
    </Stack>
  );
}

function NoOneMatches({ q, onClear }: { q: string; onClear: () => void }) {
  const t = useMessages();
  return (
    <TableRow>
      <TableCell colSpan={COLUMNS.length + 1} sx={{ py: 8 }}>
        <Stack sx={{ gap: 3, alignItems: 'center', textAlign: 'center' }}>
          <Box role="status" sx={{ fontSize: 15, fontWeight: 600 }}>
            {t.admin.users.noOneMatches(q)}
          </Box>
          <Button variant="outlined" color="inherit" onClick={onClear}>
            {t.admin.users.clearSearch}
          </Button>
        </Stack>
      </TableCell>
    </TableRow>
  );
}

/** "5 people · 1 administrator · 4 editors": deactivated users included. */
function summary(users: User[], t: Messages): string {
  const admins = users.filter((user) => user.role === 'ADMIN').length;
  const editors = users.length - admins;
  return [
    t.admin.users.people(users.length),
    t.admin.users.administrators(admins),
    t.admin.users.editors(editors),
  ].join(' · ');
}

function SkeletonRow({ width }: { width: number }) {
  return (
    <TableRow>
      <TableCell>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 3 }}>
          <Skeleton variant="circular" width={36} height={36} />
          <Skeleton width={width} height={14} />
        </Box>
      </TableCell>
      <TableCell>
        <Skeleton width={width + 60} height={14} />
      </TableCell>
      <TableCell>
        <Skeleton variant="rounded" width={72} height={24} />
      </TableCell>
      <TableCell>
        <Skeleton variant="rounded" width={64} height={24} />
      </TableCell>
      <TableCell>
        <Skeleton width={90} height={14} />
      </TableCell>
      <TableCell align="right">
        <Skeleton
          variant="rounded"
          width={140}
          height={36}
          sx={{ ml: 'auto' }}
        />
      </TableCell>
    </TableRow>
  );
}
