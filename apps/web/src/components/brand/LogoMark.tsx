interface LogoMarkProps {
  size?: number;
  /** Tile colour. Defaults to the theme's inverse colour (black on light, near-white on dark). */
  tile?: string;
  /** Glyph colour. Defaults to the colour that reads on the inverse tile. */
  glyph?: string;
}

/**
 * The DPP Studio mark: a rounded tile with four cells, the last one a check
 * (a product, its passport, verified). Decorative: always next to the wordmark.
 */
export function LogoMark({
  size = 28,
  tile = 'var(--mui-palette-inverse-main)',
  glyph = 'var(--mui-palette-inverse-contrastText)',
}: LogoMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="32" height="32" rx="8" fill={tile} />
      <rect x="8" y="8" width="7" height="7" rx="1.5" fill={glyph} />
      <rect
        x="17.875"
        y="8.875"
        width="5.25"
        height="5.25"
        rx="1"
        fill="none"
        stroke={glyph}
        strokeWidth="1.75"
      />
      <rect
        x="8.875"
        y="17.875"
        width="5.25"
        height="5.25"
        rx="1"
        fill="none"
        stroke={glyph}
        strokeWidth="1.75"
      />
      <path
        d="M17.5 20.6l2.3 2.3 4.2-4.6"
        fill="none"
        stroke={glyph}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
