'use client';

import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import NextLink from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, useId } from 'react';
import { LogoMark } from '@/components/brand/LogoMark';
import {
  initials,
  useCurrentUser,
  type UserRole,
  useSignOut,
} from '@/features/auth/session';
import { useMessages } from '@/i18n/I18nProvider';
import { sidebar } from '@/theme/tokens';
import { LanguageSwitch } from './LanguageSwitch';
import { isActive, type NavGroup, visibleNavGroups } from './nav';
import { ThemeToggle } from './ThemeToggle';

/** Skeletons on the dark sidebar: the theme's grey would glow. */
const DARK_SKELETON = { bgcolor: 'rgba(255, 255, 255, 0.12)' } as const;

interface SidebarProps {
  /** Called when a link is chosen, so the mobile drawer can close. */
  onNavigate?: () => void;
}

/**
 * Brand, navigation, theme, language, and who
 * is signed in with a way out. Dark in both
 * themes, so its colours are fixed rather than tokens. Editors don't see the
 * Administration group.
 */
export function Sidebar({ onNavigate }: SidebarProps) {
  const t = useMessages();
  const { data: user } = useCurrentUser();
  const groups = visibleNavGroups(user?.role);

  return (
    <Box
      sx={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        gap: 7,
        px: 4,
        py: 6,
        bgcolor: sidebar.bg,
        color: sidebar.text,
        // The theme's focus ring is the brand blue, which barely shows on black.
        '& :focus-visible': { outlineColor: sidebar.text },
      }}
    >
      <Box
        component={NextLink}
        href="/dashboard"
        onClick={onNavigate}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 3,
          px: 2,
          borderRadius: '8px',
          color: '#FFFFFF',
          textDecoration: 'none',
        }}
      >
        <LogoMark size={32} tile={sidebar.text} glyph={sidebar.bg} />
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            minWidth: 0,
            lineHeight: 1.2,
          }}
        >
          <Box
            component="span"
            sx={{ fontSize: 16, fontWeight: 700, letterSpacing: '-0.01em' }}
          >
            DPP Studio
          </Box>
          <Box
            component="span"
            sx={{
              fontSize: 12,
              color: sidebar.muted,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {user ? (
              user.organization.name
            ) : (
              <Skeleton width={100} sx={DARK_SKELETON} />
            )}
          </Box>
        </Box>
      </Box>

      <Box component="nav" aria-label={t.shell.frame.mainNav}>
        {/* Where the path is known only per request (/products/{id}/edit), the
            links show at once and the current one is marked when it streams in. */}
        <Suspense
          fallback={<NavGroups groups={groups} onNavigate={onNavigate} />}
        >
          <CurrentNavGroups groups={groups} onNavigate={onNavigate} />
        </Suspense>
      </Box>

      <Box
        sx={{ mt: 'auto', display: 'flex', flexDirection: 'column', gap: 3 }}
      >
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 2,
          }}
        >
          <ThemeToggle />
          <LanguageSwitch variant="sidebar" />
        </Box>
        <UserRow />
      </Box>
    </Box>
  );
}

interface NavGroupsProps {
  groups: NavGroup[];
  onNavigate?: () => void;
}

function CurrentNavGroups(props: NavGroupsProps) {
  return <NavGroups {...props} pathname={usePathname()} />;
}

/** Without a pathname, no link is marked current. */
function NavGroups({
  groups,
  pathname,
  onNavigate,
}: NavGroupsProps & { pathname?: string }) {
  return groups.map((group, index) => (
    <NavSection
      key={group.labelKey}
      group={group}
      first={index === 0}
      pathname={pathname}
      onNavigate={onNavigate}
    />
  ));
}

function NavSection({
  group,
  first,
  pathname,
  onNavigate,
}: {
  group: NavGroup;
  first: boolean;
  pathname?: string;
  onNavigate?: () => void;
}) {
  const t = useMessages();
  // The sidebar renders twice on small screens (page and drawer): ids must differ.
  const labelId = useId();
  return (
    <>
      <Box
        id={labelId}
        sx={{
          px: 3,
          pt: first ? 0 : 4.5,
          pb: 1.5,
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          color: sidebar.muted,
        }}
      >
        {t.shell.nav[group.labelKey]}
      </Box>
      <Box
        component="ul"
        aria-labelledby={labelId}
        sx={{
          listStyle: 'none',
          m: 0,
          p: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
        }}
      >
        {group.items.map(({ labelKey, href, icon: Icon }) => {
          const active = pathname !== undefined && isActive(pathname, href);
          return (
            <li key={href}>
              <Box
                component={NextLink}
                href={href}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 3,
                  minHeight: 44,
                  px: 3,
                  borderRadius: '8px',
                  fontSize: 14,
                  fontWeight: active ? 600 : 500,
                  textDecoration: 'none',
                  color: active ? sidebar.activeText : sidebar.text,
                  bgcolor: active ? sidebar.activeBg : 'transparent',
                  ...(!active && { '&:hover': { bgcolor: sidebar.panel } }),
                }}
              >
                <Icon sx={{ fontSize: 20 }} />
                {t.shell.nav[labelKey]}
              </Box>
            </li>
          );
        })}
      </Box>
    </>
  );
}

/** Who is signed in, and Sign out: straight to the sign-in page, no confirmation. */
function UserRow() {
  const t = useMessages();
  const { data: user } = useCurrentUser();
  const signOut = useSignOut();
  const roleName: Record<UserRole, string> = {
    ADMIN: t.common.administrator,
    EDITOR: t.common.editor,
  };

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5, p: 2 }}>
      <Avatar
        aria-hidden="true"
        sx={{
          width: 36,
          height: 36,
          bgcolor: sidebar.avatar,
          color: '#FFFFFF',
          fontSize: 13,
          fontWeight: 600,
        }}
      >
        {user ? initials(user.name) : null}
      </Avatar>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          noWrap
          sx={{
            fontSize: 14,
            fontWeight: 500,
            lineHeight: 1.3,
            color: '#FFFFFF',
          }}
        >
          {user ? user.name : <Skeleton width={96} sx={DARK_SKELETON} />}
        </Typography>
        <Typography
          noWrap
          sx={{ fontSize: 12, lineHeight: 1.3, color: sidebar.muted }}
        >
          {user ? (
            roleName[user.role]
          ) : (
            <Skeleton width={64} sx={DARK_SKELETON} />
          )}
        </Typography>
      </Box>
      <IconButton
        size="large"
        aria-label={t.common.signOut}
        onClick={() => signOut.mutate()}
        disabled={signOut.isPending}
        sx={{
          color: sidebar.text,
          '&:hover': { bgcolor: sidebar.panel, color: '#FFFFFF' },
        }}
      >
        {/* The design's exit icon: bracket on the right, arrow pointing out to the left. */}
        <LogoutOutlined sx={{ transform: 'scaleX(-1)' }} />
      </IconButton>
    </Box>
  );
}
