import { renderToBuffer } from '@react-pdf/renderer';
import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';
import type { PublicPassport } from '../components/PassportView';
import { PassportPdf, type PdfImage } from './PassportPdf';
import { registerPdfFonts } from './pdf-fonts';
import { coverImage, logoImage } from './pdf-images';

const file = {
  url: '/passport/p/files/f',
  name: 'file.pdf',
  contentType: 'application/pdf',
  sizeBytes: 1000,
};

const passport: PublicPassport = {
  preview: false,
  organization: {
    name: 'Test Outdoor',
    website: null,
    brandColor: null,
    logo: { url: '/passport/p/files/logo', altText: null },
  },
  product: {
    name: 'Test Shell Jacket',
    sku: 'TST-0001',
    serialNumber: 'TS0001-00001',
    description: 'A waterproof shell, 62% recycled, with taped seams.',
    category: 'Apparel',
    productionDate: '2026-09-14',
    originCountry: { code: 'PT', name: 'Portugal' },
  },
  coverImage: { url: '/passport/p/files/cover', altText: null },
  gallery: [],
  materials: [
    {
      name: 'Recycled polyamide',
      percentage: 62,
      originCountry: { code: 'TW', name: 'Taiwan' },
      isRecyclable: true,
    },
    {
      name: 'Elastane',
      percentage: 38,
      originCountry: null,
      isRecyclable: false,
    },
  ],
  sustainability: {
    carbonFootprintKgCo2e: 14.2,
    waterConsumptionLiters: 86,
    recycledContentPct: 76,
    repairabilityScore: 8.4,
    isRecyclable: true,
  },
  certifications: [
    {
      name: 'Global Recycled Standard',
      issuingAuthority: 'Textile Exchange',
      issueDate: '2026-06-10',
      expiryDate: null,
      status: 'valid',
      file,
    },
  ],
  documents: [{ kind: 'warranty', title: 'Warranty · 5 years', file }],
  passport: {
    publicId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
    url: 'https://dpp.example.com/passport/7c9e6679-7425-40de-944b-e07fc1f90ae7',
    status: 'ACTIVE',
    version: 3,
    firstPublishedAt: '2026-10-02T08:00:00.000Z',
    publishedAt: '2026-12-13T08:46:00.000Z',
    createdOn: '2026-10-02',
    qrCode: '/passport/7c9e6679-7425-40de-944b-e07fc1f90ae7/qr',
    verification: { verified: true, contentHash: 'a'.repeat(64) },
  },
};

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
    const fonts = (await draw(passport))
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
