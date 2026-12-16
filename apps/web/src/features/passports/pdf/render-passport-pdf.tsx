import 'server-only';
import { renderToBuffer } from '@react-pdf/renderer';
import { serverEnv } from '@/lib/env';
import type { PublicPassport } from '../components/PassportView';
import { PassportPdf } from './PassportPdf';
import { registerPdfFonts } from './pdf-fonts';
import { coverImage, logoImage } from './pdf-images';

/** Bytes the API serves: a passport's public files and its QR code. */
async function fromApi(path: string): Promise<Buffer> {
  const response = await fetch(`${serverEnv().API_INTERNAL_URL}${path}`, {
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`The API answered ${response.status} for ${path}.`);
  }
  return Buffer.from(await response.arrayBuffer());
}

/**
 * A published passport as a PDF: its QR code, cover and logo from the API,
 * set with the passport's own data. Throws when any of them can't be had,
 * rather than print a passport with a part missing.
 */
export async function renderPassportPdf(
  passport: PublicPassport,
  generatedAt: Date = new Date(),
): Promise<Buffer> {
  const record = passport.passport;
  if (!record) throw new Error('A preview has no passport to print.');
  registerPdfFonts();
  const [qrCode, cover, logo] = await Promise.all([
    fromApi(`/passport/${record.publicId}/qr?format=png`),
    passport.coverImage
      ? fromApi(passport.coverImage.url).then(coverImage)
      : null,
    passport.organization.logo
      ? fromApi(passport.organization.logo.url).then(logoImage)
      : null,
  ]);
  return renderToBuffer(
    <PassportPdf
      passport={passport}
      record={record}
      // The API draws the PNG 1024 px square.
      qrCode={{ data: qrCode, format: 'png', width: 1024, height: 1024 }}
      cover={cover}
      logo={logo}
      generatedAt={generatedAt}
    />,
  );
}
