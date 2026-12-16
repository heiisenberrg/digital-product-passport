'use client';

import CloseOutlined from '@mui/icons-material/CloseOutlined';
import MenuOutlined from '@mui/icons-material/MenuOutlined';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import { type ReactNode, useCallback, useState } from 'react';
import { initials, useCurrentUser } from '@/features/auth/session';
import { useMessages } from '@/i18n/I18nProvider';
import { sidebar } from '@/theme/tokens';
import { Sidebar } from './Sidebar';
import { TabTitle } from './TabTitle';

const MENU_ID = 'app-menu';

/** White icon buttons on the dark app bar and drawer. */
const ON_DARK = {
  color: '#FFFFFF',
  '&:hover': { bgcolor: sidebar.panel, color: '#FFFFFF' },
  '&:focus-visible': { outlineColor: sidebar.text },
} as const;

/**
 * The signed-in layout. From 900px (MUI `md`): the sidebar on the left, sticky,
 * and the page beside it. Below: a dark app bar whose menu button opens the
 * same sidebar in a drawer.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const t = useMessages();
  const [menuOpen, setMenuOpen] = useState(false);
  const openMenu = useCallback(() => setMenuOpen(true), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        bgcolor: 'background.default',
      }}
    >
      <TabTitle />
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          flexDirection: 'column',
          flex: 'none',
          width: 240,
          position: 'sticky',
          top: 0,
          height: '100vh',
          overflowY: 'auto',
          bgcolor: sidebar.bg,
        }}
      >
        <Sidebar />
      </Box>

      <Box
        sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}
      >
        <MobileAppBar menuOpen={menuOpen} onOpenMenu={openMenu} />
        <Box
          component="main"
          sx={{ flex: 1, p: { xs: '16px', md: '28px 40px 48px' } }}
        >
          {children}
        </Box>
      </Box>

      <Drawer
        variant="temporary"
        open={menuOpen}
        onClose={closeMenu}
        ModalProps={{ keepMounted: true }}
        sx={{ display: { md: 'none' } }}
        slotProps={{
          paper: {
            id: MENU_ID,
            role: 'dialog',
            'aria-modal': true,
            'aria-label': t.shell.frame.menu,
            sx: { width: 288, bgcolor: sidebar.bg, border: 0 },
          },
        }}
      >
        <Box
          sx={{
            height: 56,
            flex: 'none',
            px: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
          }}
        >
          <IconButton
            size="large"
            aria-label={t.shell.frame.closeMenu}
            onClick={closeMenu}
            sx={ON_DARK}
          >
            <CloseOutlined />
          </IconButton>
        </Box>
        <Sidebar onNavigate={closeMenu} />
      </Drawer>
    </Box>
  );
}

/**
 * Below 900px. "Account" opens the menu too: the menu's footer is where the
 * user's name, theme and Sign out are (no separate account menu is designed).
 */
function MobileAppBar({
  menuOpen,
  onOpenMenu,
}: {
  menuOpen: boolean;
  onOpenMenu: () => void;
}) {
  const t = useMessages();
  const { data: user } = useCurrentUser();
  const menuButton = {
    onClick: onOpenMenu,
    'aria-haspopup': 'dialog',
    'aria-expanded': menuOpen,
    'aria-controls': MENU_ID,
  } as const;

  return (
    <Box
      component="header"
      sx={{
        display: { xs: 'flex', md: 'none' },
        position: 'sticky',
        top: 0,
        zIndex: 'appBar',
        height: 56,
        px: 2,
        alignItems: 'center',
        gap: 1,
        bgcolor: sidebar.bg,
        color: '#FFFFFF',
      }}
    >
      <IconButton
        size="large"
        aria-label={t.shell.frame.openMenu}
        {...menuButton}
        sx={{ ...ON_DARK, '& .MuiSvgIcon-root': { fontSize: 22 } }}
      >
        <MenuOutlined />
      </IconButton>
      <Typography
        component="span"
        sx={{
          flex: 1,
          fontSize: 16,
          fontWeight: 700,
          letterSpacing: '-0.01em',
        }}
      >
        DPP Studio
      </Typography>
      <IconButton
        size="large"
        aria-label={t.shell.frame.account}
        {...menuButton}
        sx={ON_DARK}
      >
        <Avatar
          aria-hidden="true"
          sx={{
            width: 32,
            height: 32,
            bgcolor: sidebar.avatar,
            color: '#FFFFFF',
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          {user ? initials(user.name) : null}
        </Avatar>
      </IconButton>
    </Box>
  );
}
