'use client';

import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { useRouter } from 'next/navigation';
import { useLocale, useMessages, useSetLocale } from '@/i18n/I18nProvider';
import type { Locale } from '@/i18n/locale';
import { sidebar } from '@/theme/tokens';

/** On the sidebar, ThemeToggle's fixed colours; on a page, the theme's. */
const LOOKS = {
  sidebar: {
    track: { bgcolor: sidebar.panel },
    on: { color: sidebar.activeText, bgcolor: sidebar.activeBg },
    off: { color: sidebar.inactiveToggle, '&:hover': { color: '#FFFFFF' } },
  },
  surface: {
    track: { bgcolor: 'dpp.neutral' },
    on: { color: 'text.primary', bgcolor: 'background.paper' },
    off: { color: 'dpp.textBody', '&:hover': { color: 'text.primary' } },
  },
} as const;

interface LanguageSwitchProps {
  /** `sidebar` sits beside ThemeToggle; `surface` on light pages (sign-in, the public passport). */
  variant: 'sidebar' | 'surface';
}

/**
 * EN | IT. Choosing one re-renders the page in place, then router.refresh()
 * redraws the few parts the server renders per visit (the public passport),
 * without a reload, so nothing typed is lost.
 */
export function LanguageSwitch({ variant }: LanguageSwitchProps) {
  const t = useMessages();
  const locale = useLocale();
  const setLocale = useSetLocale();
  const router = useRouter();
  const look = LOOKS[variant];

  // Each language under its own name, so a screen reader says it in that
  // language. The name starts with the code the button shows ("IT,
  // Italiano"), so saying "click IT" to voice control finds it (WCAG 2.5.3).
  const options = [
    { value: 'en', code: 'EN', name: t.common.english },
    { value: 'it', code: 'IT', name: t.common.italian },
  ] as const;

  const choose = (next: Locale) => {
    if (next === locale) return;
    setLocale(next);
    router.refresh();
  };

  return (
    <Box
      role="group"
      aria-label={t.common.language}
      sx={{
        display: variant === 'sidebar' ? 'flex' : 'inline-flex',
        gap: 1,
        p: 1,
        borderRadius: '10px',
        ...look.track,
      }}
    >
      {options.map(({ value, code, name }) => {
        const on = value === locale;
        return (
          <ButtonBase
            key={value}
            lang={value}
            aria-label={`${code}, ${name}`}
            aria-pressed={on}
            onClick={() => choose(value)}
            sx={{
              flex: 1,
              minWidth: 40,
              height: 36,
              px: 2,
              borderRadius: '8px',
              fontFamily: 'inherit',
              fontSize: 13,
              fontWeight: on ? 600 : 500,
              ...(on ? look.on : look.off),
            }}
          >
            {code}
          </ButtonBase>
        );
      })}
    </Box>
  );
}
