import { crc32, deflateSync } from 'node:zlib';
import { expect, type Page } from '@playwright/test';

/** The seeded administrator (apps/api/prisma/seed.ts). */
export const ADMIN_EMAIL =
  process.env['E2E_ADMIN_EMAIL'] ?? 'elena.rossi@nordvik.example';

export function adminPassword(): string {
  const password = process.env['E2E_ADMIN_PASSWORD'];
  if (!password) {
    throw new Error(
      'Set E2E_ADMIN_PASSWORD to the seeded administrator’s password (SEED_ADMIN_PASSWORD).',
    );
  }
  return password;
}

/** A SKU no other run has used, so the journey can run again on the same database. */
export function uniqueSku(): string {
  return `E2E-${Date.now().toString(36).toUpperCase()}`;
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** A real PNG of one colour, made here: the API checks an upload's bytes. */
export function pngImage(width = 64, height = 48): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bits per channel
  header[9] = 2; // RGB
  // Each row: filter byte 0, then a warm red for every pixel.
  const row = Buffer.concat([
    Buffer.from([0]),
    Buffer.alloc(width * 3, Buffer.from([0xd1, 0x2d, 0x23])),
  ]);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(Array(height).fill(row)))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** A real one-page PDF with a title, made here: the API checks an upload's bytes. */
export function pdfFile(title: string): Buffer {
  const text = `BT /F1 18 Tf 56 770 Td (${title.replace(/[()\\]/g, '')}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] ' +
      '/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
  ];
  let body = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = body.length;
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = [
    'xref',
    `0 ${objects.length + 1}`,
    '0000000000 65535 f ',
    ...offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n `),
  ].join('\n');
  return Buffer.from(
    `${body}${xref}\ntrailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n` +
      `startxref\n${body.length}\n%%EOF\n`,
    'latin1',
  );
}

interface PassportListItem {
  publicId: string;
  status: 'ACTIVE' | 'WITHDRAWN';
  product: { id: string; name: string };
}

/** A live passport of the seeded organization, through the signed-in API. */
export async function liveProduct(page: Page): Promise<PassportListItem> {
  const response = await page.request.get('/api/passports?status=ACTIVE');
  expect(response.ok()).toBe(true);
  const { data } = (await response.json()) as { data: PassportListItem[] };
  const live = data.find((passport) => passport.status === 'ACTIVE');
  if (!live)
    throw new Error('The database has no live passport: run the seed.');
  return live;
}

/** The page is no wider than the window: nothing scrolls sideways. */
export async function noHorizontalScroll(page: Page): Promise<void> {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect.soft(scrollWidth, 'page width').toBeLessThanOrEqual(clientWidth);
}

/**
 * Every box that scrolls sideways (a wide table's card, a row of tabs) holds
 * what is in it. Text hidden from the eye for screen readers (visuallyHidden)
 * is absolutely positioned: in a scrolling box that isn't positioned itself,
 * it is placed by a box further out, so it escapes the scroll and can widen
 * the page. That shows at some widths only, so this looks for the cause.
 */
export async function scrollingBoxesHoldTheirContent(
  page: Page,
): Promise<void> {
  const escaped = await page.evaluate(() => {
    const found: string[] = [];
    for (const box of document.querySelectorAll<HTMLElement>('body *')) {
      const { overflowX } = getComputedStyle(box);
      if (overflowX !== 'auto' && overflowX !== 'scroll') continue;
      for (const inner of box.querySelectorAll<HTMLElement>('*')) {
        if (getComputedStyle(inner).position !== 'absolute') continue;
        // The box that places it; null when it isn't shown.
        const placedBy = inner.offsetParent;
        if (placedBy && !box.contains(placedBy)) {
          const text = (inner.textContent ?? '').trim().slice(0, 40);
          found.push(`<${inner.tagName.toLowerCase()}> "${text}"`);
        }
      }
    }
    return found;
  });
  expect.soft(escaped, 'content that escapes a scrolling box').toEqual([]);
}
