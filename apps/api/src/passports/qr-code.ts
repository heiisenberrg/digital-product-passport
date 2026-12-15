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
  // M recovers about 15% of a damaged code: enough for a printed label.
  errorCorrectionLevel: 'M',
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
      // Large enough to print at a few centimetres without blurring.
      width: 1024,
    });
    return { contentType: 'image/png', body };
  }
  const body = await QRCode.toString(text, { ...OPTIONS, type: 'svg', margin });
  return { contentType: 'image/svg+xml', body };
}
