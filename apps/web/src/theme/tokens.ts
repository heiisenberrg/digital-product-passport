/**
 * Design tokens from the DPP Studio design canvas, under meaningful names.
 *
 * The canvas names its CSS variables after their light hex value (`--cE5E5E5`), which
 * stops being true in dark mode (`--cE5E5E5` is #332E33 there). Code uses these
 * semantic names instead; each comment gives the canvas token it maps from.
 */
export interface DppTokens {
  /** Secondary body text: dialog bodies, table email cells, inactive tabs. `--c333333` */
  textBody: string;
  /** Table header rows, dialog footers, read-only fields. `--cFAFAFA` */
  surfaceMuted: string;
  /** Neutral chips, icon tiles, skeletons, segmented tracks. `--cEBEBEB` */
  neutral: string;
  /** Table row dividers, inner separators, icon-button hover. `--cEFEFEF` */
  separator: string;
  /** Menus, outline chips ("Not checked", "Deactivated"). `--cD4D4D4` */
  borderStrong: string;
  /** Inputs, secondary buttons, radio cards, dashed placeholders. `--cBDBDBD` */
  inputBorder: string;
  /** "Deactivated" chip, and file rows (a certificate's PDF). `--cF2F2F2` */
  deactivatedBg: string;
  /** Progress-bar track. `--cF4F3F3` */
  progressTrack: string;
  /** Chart bars and the highlighted "today" bar. `--cCAC8C7` / `--cD12D23` */
  chartBar: string;
  chartHighlight: string;
  /** The highlight as small text ("Today" under a chart): 4.5:1 on a card. */
  chartHighlightText: string;
  /** A link drawn in the brand colour, as text: 4.5:1 on a card. */
  link: string;
  /** Blue avatar tint and its text. `--cE8ECF5` / `--c2D4A7C` */
  blueTint: string;
  blueTintText: string;
  /** Error and withdrawn: tint, strong text on the tint, border, danger-button border, callout body. */
  errorTint: string;
  errorStrong: string;
  errorBorder: string;
  dangerBorder: string;
  errorBody: string;
  /** Draft chip and amber notes. `--cFFF1DC` / `--c7A4200` */
  draftBg: string;
  draftText: string;
  /** Warning alerts and callouts. `--cFFF4E2` / `--c6E3C00` / `--c8A4B00` / `--c3D3020` */
  warnBg: string;
  warnText: string;
  warnIcon: string;
  warnBody: string;
  /** Login hero footnote. `--cA3A3A3` */
  heroFootnote: string;
}

export const lightTokens: DppTokens = {
  textBody: '#333333',
  surfaceMuted: '#FAFAFA',
  neutral: '#EBEBEB',
  separator: '#EFEFEF',
  borderStrong: '#D4D4D4',
  inputBorder: '#BDBDBD',
  deactivatedBg: '#F2F2F2',
  progressTrack: '#F4F3F3',
  chartBar: '#CAC8C7',
  chartHighlight: '#D12D23',
  chartHighlightText: '#D12D23',
  link: '#2F3281',
  blueTint: '#E8ECF5',
  blueTintText: '#2D4A7C',
  errorTint: '#FDF0EE',
  errorStrong: '#8C1D13',
  errorBorder: '#F0C6C0',
  dangerBorder: '#E8B4AE',
  errorBody: '#3D2522',
  draftBg: '#FFF1DC',
  draftText: '#7A4200',
  warnBg: '#FFF4E2',
  warnText: '#6E3C00',
  warnIcon: '#8A4B00',
  warnBody: '#3D3020',
  heroFootnote: '#A3A3A3',
};

export const darkTokens: DppTokens = {
  textBody: '#D2CDD0',
  surfaceMuted: '#201C20',
  neutral: '#2E292E',
  separator: '#2A262A',
  borderStrong: '#3E383E',
  inputBorder: '#4A444A',
  deactivatedBg: '#242024',
  progressTrack: '#2A262A',
  chartBar: '#5A5459',
  chartHighlight: '#E5463C',
  // The bars' red is 4.46:1 on a card, just short for 12 px text.
  chartHighlightText: '#EA5A51',
  // primary.main (#4A4FC0) is a button colour: 2.7:1 as text on a card.
  link: '#9EA1F5',
  blueTint: '#1E2640',
  blueTintText: '#AFC0E8',
  errorTint: '#3A1714',
  errorStrong: '#F59B92',
  errorBorder: '#6B2A24',
  dangerBorder: '#6B2A24',
  errorBody: '#F3D6D2',
  draftBg: '#3A2A12',
  draftText: '#F2C27A',
  warnBg: '#3A2A12',
  warnText: '#F2C27A',
  warnIcon: '#F2C27A',
  warnBody: '#EADBC2',
  heroFootnote: '#8A8489',
};

/** The sidebar and mobile app bar are dark in both themes. */
export const sidebar = {
  bg: '#090709',
  text: '#E5E5E5',
  activeBg: '#E5E5E5',
  activeText: '#090709',
  muted: '#A3A3A3',
  panel: '#1A171A',
  avatar: '#333333',
  inactiveToggle: '#C4C4C4',
} as const;

/** Modal and drawer backdrop, both themes. */
export const overlay = 'rgba(9, 7, 9, 0.55)';

/** The destructive confirm button keeps this red in dark mode too. */
export const dangerFill = '#B42318';
