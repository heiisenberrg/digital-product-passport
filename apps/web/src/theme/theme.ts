'use client';

import { itIT } from '@mui/material/locale';
import {
  createTheme,
  type Shadows,
  type ThemeOptions,
} from '@mui/material/styles';
import { dangerFill, darkTokens, lightTokens, overlay } from './tokens';

const sans = 'var(--font-sans), "IBM Plex Sans", system-ui, sans-serif';
const mono = 'var(--font-mono), "IBM Plex Mono", ui-monospace, monospace';

/**
 * The MUI theme, built from the design canvas tokens (see tokens.ts).
 *
 * - Light and dark are two colour schemes of one theme, emitted as CSS variables.
 *   The `dark` class on <html> switches them, set before first paint by
 *   InitColorSchemeScript, so there is no flash of the wrong theme.
 * - The design is flat: no shadows, elevation comes from 1px borders.
 * - Controls are 44px tall (WCAG 2.2 target size); buttons never upper-case.
 */
const options: ThemeOptions = {
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: '#2F3281', contrastText: '#FFFFFF' },
        error: { main: '#B42318', contrastText: '#FFFFFF' },
        warning: { main: '#8A4B00', contrastText: '#FFFFFF' },
        inverse: {
          main: '#090709',
          light: '#333333',
          dark: '#000000',
          contrastText: '#FFFFFF',
        },
        text: { primary: '#090709', secondary: '#555555', disabled: '#AAAAAA' },
        background: { default: '#F6F6F6', paper: '#FFFFFF' },
        divider: '#E5E5E5',
        action: {
          hover: '#EFEFEF',
          disabledBackground: '#EBEBEB',
          disabled: '#AAAAAA',
        },
        dpp: lightTokens,
      },
    },
    dark: {
      palette: {
        primary: { main: '#4A4FC0', contrastText: '#FFFFFF' },
        error: { main: '#F07167', contrastText: '#090709' },
        warning: { main: '#F2C27A', contrastText: '#090709' },
        inverse: {
          main: '#F3F1F2',
          light: '#FFFFFF',
          dark: '#D2CDD0',
          contrastText: '#090709',
        },
        text: { primary: '#F3F1F2', secondary: '#A9A3A7', disabled: '#6E686C' },
        background: { default: '#0F0D0F', paper: '#1A171A' },
        divider: '#332E33',
        action: {
          hover: '#2A262A',
          disabledBackground: '#2E292E',
          disabled: '#6E686C',
        },
        dpp: darkTokens,
      },
    },
  },
  spacing: 4,
  shape: { borderRadius: 8 },
  shadows: Array(25).fill('none') as Shadows,
  typography: {
    fontFamily: sans,
    fontSize: 14,
    // Page title
    h1: {
      fontSize: 28,
      fontWeight: 600,
      lineHeight: '36px',
      letterSpacing: '-0.01em',
    },
    // Dialog and empty-state titles
    h2: { fontSize: 20, fontWeight: 600, lineHeight: '28px' },
    // Card section headings
    h3: { fontSize: 17, fontWeight: 600, lineHeight: '24px' },
    // Dashboard card headings
    h4: { fontSize: 16, fontWeight: 600, lineHeight: '24px' },
    // Small headings (rail cards, "Change password")
    h5: { fontSize: 15, fontWeight: 600, lineHeight: '22px' },
    h6: { fontSize: 14, fontWeight: 600, lineHeight: '20px' },
    // Body large: dialog bodies, empty states
    subtitle1: { fontSize: 15, fontWeight: 400, lineHeight: '24px' },
    // Labels
    subtitle2: { fontSize: 14, fontWeight: 500, lineHeight: '20px' },
    // Default UI text: tables, inputs, nav
    body1: { fontSize: 14, fontWeight: 400, lineHeight: '20px' },
    // Small text: card subtitles, breadcrumbs, captions
    body2: { fontSize: 13, fontWeight: 400, lineHeight: '18px' },
    // Hints
    caption: { fontSize: 12, fontWeight: 400, lineHeight: '18px' },
    overline: {
      fontSize: 11,
      fontWeight: 600,
      lineHeight: '16px',
      letterSpacing: '0.08em',
      textTransform: 'uppercase',
    },
    button: { fontSize: 14, fontWeight: 600, textTransform: 'none' },
    kpi: {
      fontSize: 34,
      fontWeight: 600,
      lineHeight: '40px',
      letterSpacing: '-0.02em',
    },
    mono: { fontFamily: mono, fontSize: 13, lineHeight: '18px' },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: (theme) => ({
        // The design has no focus styles: this ring makes keyboard focus visible.
        ':focus-visible': {
          outline: `2px solid ${theme.vars.palette.primary.main}`,
          outlineOffset: 2,
        },
        a: { color: theme.vars.palette.text.primary },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': {
            animationDuration: '0.01ms !important',
            transitionDuration: '0.01ms !important',
          },
        },
      }),
    },
    MuiTypography: {
      defaultProps: {
        variantMapping: {
          kpi: 'p',
          mono: 'span',
          subtitle1: 'p',
          subtitle2: 'p',
        },
      },
    },
    MuiButtonBase: { defaultProps: { disableRipple: true } },
    MuiButton: {
      defaultProps: { disableElevation: true, variant: 'contained' },
      styleOverrides: {
        root: ({ theme }) => ({
          minHeight: 44,
          padding: '0 18px',
          borderRadius: 8,
          gap: 8,
          whiteSpace: 'nowrap',
          '& .MuiButton-startIcon, & .MuiButton-endIcon': { margin: 0 },
          '& .MuiSvgIcon-root': { fontSize: 18 },
          variants: [
            {
              props: { size: 'small' },
              style: { minHeight: 36, padding: '0 12px', fontSize: 13 },
            },
            {
              props: { size: 'medium', variant: 'outlined' },
              style: { padding: '0 16px' },
            },
            {
              // Secondary button: white surface, grey border, regular weight.
              props: { variant: 'outlined', color: 'inherit' },
              style: {
                fontWeight: 500,
                color: theme.vars.palette.text.primary,
                backgroundColor: theme.vars.palette.background.paper,
                borderColor: theme.vars.palette.dpp.inputBorder,
                '&:hover': { backgroundColor: theme.vars.palette.action.hover },
              },
            },
            {
              // Danger outline: "Deactivate", "Remove", "Delete product".
              props: { variant: 'outlined', color: 'error' },
              style: {
                borderColor: theme.vars.palette.dpp.dangerBorder,
                backgroundColor: theme.vars.palette.background.paper,
              },
            },
            {
              // Destructive confirm keeps the same red in both themes.
              props: { variant: 'contained', color: 'error' },
              style: {
                backgroundColor: dangerFill,
                color: '#FFFFFF',
                '&:hover': { backgroundColor: '#912018' },
              },
            },
            {
              props: { variant: 'text' },
              style: { padding: '0 8px', minHeight: 36 },
            },
          ],
        }),
        contained: ({ theme }) => ({
          // A disabled button looks inert: grey fill, grey text.
          '&.Mui-disabled:not(.MuiButton-loading)': {
            backgroundColor: theme.vars.palette.dpp.neutral,
            color: theme.vars.palette.text.disabled,
          },
          // A loading one is busy, not unavailable (the design has no loading
          // state): it keeps its fill, and a spinner takes the label's place.
          '&.MuiButton-loading': {
            backgroundColor: 'var(--variant-containedBg)',
            color: 'transparent',
            '& .MuiButton-loadingIndicator': {
              color: 'var(--variant-containedColor)',
            },
          },
        }),
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: ({ theme }) => ({
          width: 36,
          height: 36,
          borderRadius: 8,
          color: theme.vars.palette.dpp.textBody,
          '& .MuiSvgIcon-root': { fontSize: 18 },
          '&:hover': {
            backgroundColor: theme.vars.palette.dpp.separator,
            color: theme.vars.palette.text.primary,
          },
          variants: [
            {
              props: { size: 'large' },
              style: {
                width: 44,
                height: 44,
                '& .MuiSvgIcon-root': { fontSize: 20 },
              },
            },
            {
              props: { color: 'error' },
              style: { color: theme.vars.palette.error.main },
            },
          ],
        }),
      },
    },
    MuiPaper: {
      defaultProps: { variant: 'outlined' },
      styleOverrides: {
        outlined: ({ theme }) => ({ borderColor: theme.vars.palette.divider }),
      },
    },
    MuiCard: {
      defaultProps: { variant: 'outlined' },
      styleOverrides: { root: { borderRadius: 12 } },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: ({ theme }) => ({
          minHeight: 44,
          borderRadius: 8,
          backgroundColor: theme.vars.palette.background.paper,
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: theme.vars.palette.dpp.inputBorder,
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: theme.vars.palette.text.secondary,
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: theme.vars.palette.primary.main,
            borderWidth: 2,
          },
          '&.Mui-error .MuiOutlinedInput-notchedOutline': {
            borderColor: theme.vars.palette.error.main,
            borderWidth: 2,
          },
          '&.Mui-disabled': {
            backgroundColor: theme.vars.palette.dpp.surfaceMuted,
          },
        }),
        input: { padding: '0 12px', height: 44, boxSizing: 'border-box' },
        multiline: {
          padding: 12,
          '& .MuiOutlinedInput-input': {
            height: 'auto',
            padding: 0,
            lineHeight: '22px',
          },
        },
      },
    },
    MuiFormLabel: {
      styleOverrides: {
        root: ({ theme }) => ({
          fontSize: 14,
          fontWeight: 500,
          color: theme.vars.palette.text.primary,
          '&.Mui-focused, &.Mui-error': {
            color: theme.vars.palette.text.primary,
          },
        }),
        asterisk: ({ theme }) => ({ color: theme.vars.palette.error.main }),
      },
    },
    MuiFormHelperText: {
      styleOverrides: {
        root: ({ theme }) => ({
          margin: 0,
          fontSize: 13,
          lineHeight: '18px',
          color: theme.vars.palette.text.secondary,
        }),
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          height: 'auto',
          borderRadius: 999,
          fontSize: 12,
          fontWeight: 600,
          lineHeight: '18px',
        },
        label: { padding: '3px 10px' },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: ({ theme }) => ({
          padding: '12px 16px',
          fontSize: 14,
          borderBottom: `1px solid ${theme.vars.palette.dpp.separator}`,
        }),
        head: ({ theme }) => ({
          fontSize: 12,
          fontWeight: 600,
          color: theme.vars.palette.text.secondary,
          backgroundColor: theme.vars.palette.dpp.surfaceMuted,
          borderBottom: `1px solid ${theme.vars.palette.divider}`,
          whiteSpace: 'nowrap',
        }),
      },
    },
    MuiTableRow: {
      styleOverrides: {
        // Body cells only (row headers are <th> too); the header row keeps its rule.
        root: { '&:last-child > .MuiTableCell-body': { borderBottom: 0 } },
      },
    },
    MuiTabs: {
      styleOverrides: {
        root: ({ theme }) => ({
          minHeight: 44,
          borderBottom: `1px solid ${theme.vars.palette.divider}`,
        }),
        indicator: ({ theme }) => ({
          height: 3,
          backgroundColor: theme.vars.palette.text.primary,
        }),
      },
    },
    MuiTab: {
      styleOverrides: {
        root: ({ theme }) => ({
          minHeight: 44,
          minWidth: 0,
          padding: '0 14px',
          fontSize: 14,
          fontWeight: 500,
          textTransform: 'none',
          color: theme.vars.palette.dpp.textBody,
          '&.Mui-selected': {
            fontWeight: 600,
            color: theme.vars.palette.text.primary,
          },
          '&.Mui-disabled': { color: theme.vars.palette.text.disabled },
        }),
      },
    },
    MuiDialog: {
      styleOverrides: {
        // Dialogs sit near the top of the screen, not centred.
        container: { alignItems: 'flex-start', paddingTop: 80 },
        paper: ({ theme }) => ({
          margin: '0 24px',
          width: 'calc(100% - 48px)',
          borderRadius: 12,
          border: `1px solid ${theme.vars.palette.divider}`,
        }),
      },
    },
    MuiBackdrop: {
      styleOverrides: {
        root: {
          variants: [
            {
              props: { invisible: false },
              style: { backgroundColor: overlay },
            },
          ],
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          padding: '20px 24px 0',
          fontSize: 20,
          fontWeight: 600,
          lineHeight: '28px',
        },
      },
    },
    MuiDialogContent: {
      styleOverrides: { root: { padding: '20px 24px' } },
    },
    MuiDialogActions: {
      styleOverrides: {
        root: ({ theme }) => ({
          padding: '16px 24px',
          gap: 10,
          flexWrap: 'wrap',
          borderTop: `1px solid ${theme.vars.palette.divider}`,
          backgroundColor: theme.vars.palette.dpp.surfaceMuted,
          '& > :not(style) ~ :not(style)': { marginLeft: 0 },
        }),
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          padding: '12px 14px',
          borderRadius: 8,
          fontSize: 14,
          lineHeight: '20px',
          // MUI 9 dropped the compound keys (standardError …): style by props instead.
          variants: [
            {
              props: { variant: 'standard', severity: 'error' },
              style: ({ theme }) => ({
                backgroundColor: theme.vars.palette.dpp.errorTint,
                color: theme.vars.palette.dpp.errorStrong,
                border: `1px solid ${theme.vars.palette.dpp.errorBorder}`,
                '& .MuiAlert-icon': { color: theme.vars.palette.error.main },
              }),
            },
            {
              props: { variant: 'standard', severity: 'warning' },
              style: ({ theme }) => ({
                backgroundColor: theme.vars.palette.dpp.warnBg,
                color: theme.vars.palette.dpp.warnText,
                border: `1px solid ${theme.vars.palette.dpp.draftBg}`,
                '& .MuiAlert-icon': { color: theme.vars.palette.dpp.warnIcon },
              }),
            },
            {
              props: { variant: 'standard', severity: 'info' },
              style: ({ theme }) => ({
                backgroundColor: theme.vars.palette.background.paper,
                color: theme.vars.palette.dpp.textBody,
                border: `1px solid ${theme.vars.palette.divider}`,
                '& .MuiAlert-icon': { color: theme.vars.palette.dpp.textBody },
              }),
            },
          ],
        },
        icon: { padding: 0, marginRight: 10, opacity: 1 },
        message: { padding: 0 },
      },
    },
    MuiSkeleton: {
      defaultProps: { animation: 'pulse' },
      styleOverrides: {
        root: ({ theme }) => ({
          backgroundColor: theme.vars.palette.dpp.neutral,
          borderRadius: 6,
        }),
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: ({ theme }) => ({
          borderRadius: 10,
          border: `1px solid ${theme.vars.palette.dpp.borderStrong}`,
          minWidth: 200,
        }),
        list: { padding: '6px 0' },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: ({ theme }) => ({
          minHeight: 44,
          padding: '0 14px',
          fontSize: 14,
          // MUI drops the height to auto from 600px up; menus keep 44px targets.
          [theme.breakpoints.up('sm')]: { minHeight: 44 },
        }),
      },
    },
    MuiTooltip: {
      defaultProps: { arrow: true },
    },
  },
};

export const theme = createTheme(options);

/** The same theme with MUI's own words (pagination, "Close") in Italian. */
export const italianTheme = createTheme(options, itIT);
