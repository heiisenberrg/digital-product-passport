import { renderToBuffer } from '@react-pdf/renderer';
import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';
import { PASSPORT } from '@/test/fixtures';
import type { PublicPassport } from '../components/PassportView';
import { PassportPdf, type PdfImage } from './PassportPdf';
import { registerPdfFonts } from './pdf-fonts';
import { coverImage, logoImage } from './pdf-images';

const passport = PASSPORT;
const record = passport.passport!;

/** A plain image, made here: these tests need no files. */
function picture(
  width: number,
  height: number,
  format: 'png' | 'webp' | 'jpeg',
): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 200, g: 60, b: 40, alpha: format === 'png' ? 0.5 : 1 },
    },
  })
    .toFormat(format)
    .toBuffer();
}

/** Pages in the PDF: one `/Type /Page` object each (not `/Pages`, the tree). */
function pageCount(pdf: Buffer): number {
  return pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length ?? 0;
}

describe('the passport PDF', () => {
  let qrCode: PdfImage;
  let cover: PdfImage;
  let logo: PdfImage;

  beforeAll(async () => {
    registerPdfFonts();
    qrCode = {
      data: await picture(64, 64, 'png'),
      format: 'png',
      width: 64,
      height: 64,
    };
    cover = await coverImage(await picture(800, 600, 'webp'));
    logo = await logoImage(await picture(400, 100, 'png'));
  });

  const draw = (shown: PublicPassport, withImages = true) =>
    renderToBuffer(
      <PassportPdf
        passport={shown}
        locale="en"
        record={record}
        qrCode={qrCode}
        cover={withImages ? cover : null}
        logo={withImages ? logo : null}
        generatedAt={new Date(2026, 11, 13)}
      />,
    );

  it('puts certifications and documents on a second A4 page', async () => {
    const pdf = await draw(passport);
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pageCount(pdf)).toBe(2);
    // A4 in points, as pdfkit writes them.
    expect(pdf.toString('latin1')).toContain(
      '/MediaBox [0 0 595.280029 841.890015]',
    );
  });

  it('writes in the embedded IBM Plex fonts only', async () => {
    // A description in paragraphs, as typed in its multiline field.
    const paragraphs = {
      ...passport,
      product: {
        ...passport.product,
        description:
          'A waterproof shell, 62% recycled.\n\nTaped seams, and a hood that packs into the collar.',
      },
    };
    const fonts = (await draw(paragraphs))
      .toString('latin1')
      .match(/\/BaseFont\s*\/[^\s/>]+/g);
    // A "\n" in a <Text> would add Helvetica, which the PDF doesn't embed.
    expect(new Set(fonts?.map((font) => font.replace(/.*[/+]/, '')))).toEqual(
      new Set(['IBMPlexSans', 'IBMPlexSans-SmBld', 'IBMPlexMono']),
    );
  });

  it('fits on one page without them, and without a cover or logo', async () => {
    const pdf = await draw(
      { ...passport, certifications: [], documents: [] },
      false,
    );
    expect(pageCount(pdf)).toBe(1);
  });

  it('starts the second page with documents when there are no certifications', async () => {
    const pdf = await draw({ ...passport, certifications: [] });
    expect(pageCount(pdf)).toBe(2);
  });

  it('writes an Italian PDF, accents included, in the same fonts', async () => {
    const pdf = await renderToBuffer(
      <PassportPdf
        passport={passport}
        record={record}
        qrCode={qrCode}
        cover={cover}
        logo={logo}
        generatedAt={new Date(2026, 11, 13)}
        locale="it"
      />,
    );
    const text = pdf.toString('latin1');
    // The document says its language, for screen readers and search.
    expect(text).toContain('/Lang (it)');
    const fonts = text.match(/\/BaseFont\s*\/[^\s/>]+/g);
    expect(new Set(fonts?.map((font) => font.replace(/.*[/+]/, '')))).toEqual(
      new Set(['IBMPlexSans', 'IBMPlexSans-SmBld', 'IBMPlexMono']),
    );
  });
});

describe('images for the PDF', () => {
  it('turns a WebP cover into a JPEG no larger than 1200 px', async () => {
    const image = await coverImage(await picture(3000, 2000, 'webp'));
    expect(image).toMatchObject({ format: 'jpg', width: 1200, height: 800 });
    // JPEG's start-of-image marker.
    expect(image.data.readUInt16BE(0)).toBe(0xffd8);
  });

  it('leaves a small cover its size', async () => {
    const image = await coverImage(await picture(400, 300, 'jpeg'));
    expect(image).toMatchObject({ width: 400, height: 300 });
  });

  it('keeps a logo a PNG with its transparency, at most 160 px tall', async () => {
    const image = await logoImage(await picture(1200, 400, 'png'));
    expect(image).toMatchObject({ format: 'png', width: 480, height: 160 });
    const meta = await sharp(image.data).metadata();
    expect(meta.hasAlpha).toBe(true);
  });
});
