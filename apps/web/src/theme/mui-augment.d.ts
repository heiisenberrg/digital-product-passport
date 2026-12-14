import type { CSSProperties } from 'react';
import type { DppTokens } from './tokens';

/**
 * Tells TypeScript about the theme keys we add to MUI's, so `palette.dpp.neutral`,
 * `<Button color="inverse">` and `<Typography variant="mono">` type-check.
 */
declare module '@mui/material/styles' {
  interface Palette {
    /** Strong neutral: black on light, near-white on dark (`--inv` / `--on-inv`). */
    inverse: Palette['primary'];
    dpp: DppTokens;
  }
  interface PaletteOptions {
    inverse?: PaletteOptions['primary'];
    dpp?: DppTokens;
  }
  interface TypographyVariants {
    kpi: CSSProperties;
    mono: CSSProperties;
  }
  interface TypographyVariantsOptions {
    kpi?: CSSProperties;
    mono?: CSSProperties;
  }
}

declare module '@mui/material/Typography' {
  interface TypographyPropsVariantOverrides {
    kpi: true;
    mono: true;
  }
}

declare module '@mui/material/Button' {
  interface ButtonPropsColorOverrides {
    inverse: true;
  }
}

declare module '@mui/material/IconButton' {
  interface IconButtonPropsColorOverrides {
    inverse: true;
  }
}
