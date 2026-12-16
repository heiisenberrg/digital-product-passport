import { join } from 'node:path';
import { Font } from '@react-pdf/renderer';
import { PDF_FONTS } from './PassportPdf';

/**
 * The fonts ship with the app (SIL Open Font License, fonts/OFL.txt): IBM
 * Plex, as on screen, with every glyph the passport uses (₂, ’, ·, accents).
 * next.config.ts traces this folder into the standalone build.
 */
const FONTS = join(process.cwd(), 'src/features/passports/pdf/fonts');

let registered = false;

/** Tells react-pdf where the passport's fonts are. Once per process. */
export function registerPdfFonts() {
  if (registered) return;
  Font.register({
    family: PDF_FONTS.sans,
    fonts: [
      { src: join(FONTS, 'IBMPlexSans-Regular.woff'), fontWeight: 400 },
      { src: join(FONTS, 'IBMPlexSans-SemiBold.woff'), fontWeight: 600 },
    ],
  });
  Font.register({
    family: PDF_FONTS.mono,
    src: join(FONTS, 'IBMPlexMono-Regular.woff'),
  });
  // Whole words only: no hyphen is ever added to a name, SKU or description.
  Font.registerHyphenationCallback((word) => [word]);
  registered = true;
}
