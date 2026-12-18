import QRCode from 'qrcode';

export type QrFormat = 'svg' | 'png';

/**
 * What a passport's QR code encodes: PUBLIC_BASE_URL/q/{publicId}. That
 * address counts the scan and forwards to the passport page, so a scan can be
 * told apart from someone following the plain /passport link.
 */
export function scanUrl(publicBaseUrl: string, publicId: string): string {
  return `${publicBaseUrl}/q/${publicId}`;
}

const OPTIONS = {
  // Q recovers about 25% of a damaged code, for labels that get scuffed; the
  // cost is a denser code (41 modules a side for a passport link, not 33).
  errorCorrectionLevel: 'Q',
  // Dark on white in both themes: scanners expect it.
  color: { dark: '#090709ff', light: '#ffffffff' },
} as const;

/**
 * The code as a file. `margin` is the quiet zone in modules: the standard 4
 * for a download that goes to print, 2 on screen where a white box surrounds it.
 */
export async function renderQr(
  text: string,
  format: QrFormat,
  margin: number,
): Promise<{ contentType: string; body: string | Buffer }> {
  if (format === 'png') {
    const body = await QRCode.toBuffer(text, {
      ...OPTIONS,
      type: 'png',
      margin,
      // Large enough to print at a few centimetres without blurring. The
      // library floors size × (width / size), which floating point leaves at
      // 1023.99… for some sizes (49 modules with the print margin): half a
      // pixel more makes every size 1024.
      width: 1024.5,
    });
    return { contentType: 'image/png', body };
  }
  const body = await QRCode.toString(text, { ...OPTIONS, type: 'svg', margin });
  return { contentType: 'image/svg+xml', body };
}
