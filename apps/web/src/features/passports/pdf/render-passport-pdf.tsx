import 'server-only';
import { renderToBuffer } from '@react-pdf/renderer';
import type { Locale } from '@/i18n/locale';
import { serverEnv } from '@/lib/env';
import type { PublicPassport } from '../components/PassportView';
import { PassportPdf } from './PassportPdf';
import { registerPdfFonts } from './pdf-fonts';
import { coverImage, logoImage } from './pdf-images';

/**
 * Bytes the API serves: a passport's public files and its QR code. The paths
 * come from the API's own answer, never from the visitor; still, only paths
 * under /passport/ are fetched, from the API and nowhere it redirects, and
 * none may take longer than 10 seconds. `forwardedFor` is the visitor's
 * X-Forwarded-For, passed on so the API counts the request against them, not
 * against this server (the QR code's limit, PublicThrottlerGuard).
 */
async function fromApi(path: string, forwardedFor?: string): Promise<Buffer> {
  if (!path.startsWith('/passport/')) {
    throw new Error(`Not a passport's file: ${path}`);
  }
  const response = await fetch(`${serverEnv().API_INTERNAL_URL}${path}`, {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
    headers: forwardedFor ? { 'X-Forwarded-For': forwardedFor } : undefined,
  });
  if (!response.ok) {
    throw new Error(`The API answered ${response.status} for ${path}.`);
  }
  return Buffer.from(await response.arrayBuffer());
}

/**
 * A published passport as a PDF in `locale`: its QR code, cover and logo from
 * the API, set with the passport's own data. Throws when any of them can't be
 * had, rather than print a passport with a part missing. `forwardedFor`, the
 * visitor's X-Forwarded-For, goes with those requests.
 */
export async function renderPassportPdf(
  passport: PublicPassport,
  generatedAt: Date = new Date(),
  locale: Locale = 'en',
  forwardedFor?: string,
): Promise<Buffer> {
  const record = passport.passport;
  if (!record) throw new Error('A preview has no passport to print.');
  registerPdfFonts();
  const [qrCode, cover, logo] = await Promise.all([
    fromApi(`/passport/${record.publicId}/qr?format=png`, forwardedFor),
    passport.coverImage
      ? fromApi(passport.coverImage.url, forwardedFor).then(coverImage)
      : null,
    passport.organization.logo
      ? fromApi(passport.organization.logo.url, forwardedFor).then(logoImage)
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
      locale={locale}
    />,
  );
}
