import sharp from 'sharp';
import type { PdfImage } from './PassportPdf';

/**
 * The cover as a JPEG no larger than the page needs: react-pdf reads only
 * JPEG and PNG (a cover may be WebP), and a 5 MB photo would make a 5 MB PDF.
 * Turned upright from its EXIF orientation, on white where it was clear.
 */
export async function coverImage(bytes: Buffer): Promise<PdfImage> {
  const { data, info } = await sharp(bytes)
    .rotate()
    .resize({
      width: 1200,
      height: 1200,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
  return { data, format: 'jpg', width: info.width, height: info.height };
}

/** The logo as a PNG, keeping its transparency, at most 160 px tall. */
export async function logoImage(bytes: Buffer): Promise<PdfImage> {
  const { data, info } = await sharp(bytes)
    .resize({
      width: 600,
      height: 160,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { data, format: 'png', width: info.width, height: info.height };
}
