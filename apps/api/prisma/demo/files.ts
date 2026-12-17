import { crc32, deflateSync } from 'node:zlib';

/**
 * The demo's placeholder files, generated rather than shipped: product
 * pictures as PNGs and certificates and documents as one-page PDFs, each
 * saying it is a placeholder.
 */

/** "#C8442F" → [200, 68, 47]. */
export function rgbOf(hex: string): [number, number, number] {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) throw new Error(`Not a colour: ${hex}`);
  return [
    Number.parseInt(match[1] ?? '', 16),
    Number.parseInt(match[2] ?? '', 16),
    Number.parseInt(match[3] ?? '', 16),
  ];
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/**
 * A square product picture: a pale backdrop in the product's colour fading
 * down, the colour itself as a disc in the middle, and a soft shadow under it.
 */
export function placeholderPng(color: string, size = 960): Buffer {
  const base = rgbOf(color);
  const tint = (white: number) =>
    base.map((channel) => channel + (255 - channel) * white);
  const center = size / 2;
  const radius = size * 0.27;
  const shadowY = center + radius + size * 0.07;

  const rows = Buffer.alloc((size * 3 + 1) * size);
  let offset = 0;
  for (let y = 0; y < size; y += 1) {
    rows[offset] = 0; // No filter.
    offset += 1;
    // The backdrop: 88% white at the top, 72% at the bottom.
    const backdrop = tint(0.88 - 0.16 * (y / size));
    for (let x = 0; x < size; x += 1) {
      // A soft elliptical shadow under the disc.
      const sx = (x - center) / (radius * 1.1);
      const sy = (y - shadowY) / (size * 0.025);
      const shade = 1 - Math.max(0, 1 - (sx * sx + sy * sy)) * 0.18;
      // The disc, lighter towards the top left, its edge smoothed.
      const distance = Math.hypot(x - center, y - center);
      const cover = Math.min(1, Math.max(0, (radius - distance) / 1.5 + 0.5));
      const glow = Math.hypot(x - center * 0.8, y - center * 0.8) / radius;
      const disc = tint(0.12 * Math.max(0, 1 - glow));
      for (let channel = 0; channel < 3; channel += 1) {
        const back = (backdrop[channel] ?? 0) * shade;
        const value = (disc[channel] ?? 0) * cover + back * (1 - cover);
        rows[offset] = Math.round(value);
        offset += 1;
      }
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // Bits per channel.
  header[9] = 2; // RGB.
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Typography outside Latin-1, as its plain ASCII form. */
const ASCII_FORMS: Record<string, string> = {
  '‘': "'",
  '’': "'",
  '“': '"',
  '”': '"',
  '–': '-',
  '—': '-',
  '…': '...',
};

/**
 * Text for a PDF string: Latin-1 only (the fonts' WinAnsi encoding), with
 * ( ) \ escaped. Names come from the database as an admin typed them, so
 * typography is folded to ASCII and any other character outside Latin-1 shows
 * as "?", rather than stopping the seed.
 */
function pdfText(text: string): string {
  return text
    .normalize('NFC') // An "é" typed as "e" plus an accent becomes one "é".
    .replace(/[‘’“”–—…]/g, (character) => ASCII_FORMS[character] ?? '?')
    .replace(/[^ -ÿ]/gu, '?')
    .replace(/[\\()]/g, (character) => `\\${character}`);
}

/**
 * A one-page A4 PDF: a title, then lines of text. Helvetica, so no font is
 * embedded; offsets in the cross-reference table are byte counts.
 */
export function placeholderPdf(title: string, lines: string[]): Buffer {
  const text = [
    'BT',
    '/F2 22 Tf',
    '56 770 Td',
    `(${pdfText(title)}) Tj`,
    '/F1 11 Tf',
    '16 TL',
    '0 -34 Td',
    ...lines.map((line) => `(${pdfText(line)}) Tj T*`),
    'ET',
  ].join('\n');
  const stream = Buffer.from(text, 'latin1');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] ' +
      '/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    `<< /Length ${stream.length} >>\nstream\n${text}\nendstream`,
    `<< /Title (${pdfText(title)}) /Producer (DPP Studio demo seed) >>`,
  ];

  const parts: Buffer[] = [
    Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1'),
  ];
  let length = parts[0]?.length ?? 0;
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(length);
    const object = Buffer.from(
      `${index + 1} 0 obj\n${body}\nendobj\n`,
      'latin1',
    );
    parts.push(object);
    length += object.length;
  });
  // Each entry is exactly 20 bytes: 10 digits, 5 digits, a letter, " \n".
  const xref = [
    'xref',
    `0 ${objects.length + 1}`,
    '0000000000 65535 f ',
    ...offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n `),
    'trailer',
    `<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>`,
    'startxref',
    String(length),
    '%%EOF',
    '',
  ].join('\n');
  parts.push(Buffer.from(xref, 'latin1'));
  return Buffer.concat(parts);
}
