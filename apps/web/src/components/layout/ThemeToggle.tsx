'use client';

import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { useColorScheme } from '@mui/material/styles';
import { useMessages } from '@/i18n/I18nProvider';
import { sidebar } from '@/theme/tokens';

const OPTIONS = [
  { mode: 'light', Icon: LightModeOutlined },
  { mode: 'dark', Icon: DarkModeOutlined },
] as const;

/**
 * Light / Dark in the sidebar footer. It shows the theme in use, also when that
 * comes from the system setting; choosing one saves it in this browser.
 * Nothing is pressed until the page has loaded, when the theme becomes known.
 */
export function ThemeToggle() {
  const t = useMessages();
  const { mode, systemMode, setMode } = useColorScheme();
  const current = mode === 'system' ? systemMode : mode;

  return (
    <Box
      role="group"
      aria-label={t.shell.theme.label}
      sx={{
        display: 'flex',
        gap: 1,
        p: 1,
        borderRadius: '10px',
        bgcolor: sidebar.panel,
      }}
    >
      {OPTIONS.map(({ mode: option, Icon }) => {
        const on = current === option;
        return (
          <ButtonBase
            key={option}
            aria-pressed={on}
            onClick={() => setMode(option)}
            sx={{
              flex: 1,
              height: 36,
              gap: 1.5,
              borderRadius: '8px',
              fontFamily: 'inherit',
              fontSize: 13,
              fontWeight: on ? 600 : 500,
              color: on ? sidebar.activeText : sidebar.inactiveToggle,
              bgcolor: on ? sidebar.activeBg : 'transparent',
              ...(!on && { '&:hover': { color: '#FFFFFF' } }),
            }}
          >
            <Icon sx={{ fontSize: 16 }} />
            {t.shell.theme[option]}
          </ButtonBase>
        );
      })}
    </Box>
  );
}
