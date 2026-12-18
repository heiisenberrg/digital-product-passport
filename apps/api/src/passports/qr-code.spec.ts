import QRCode from 'qrcode';
import { describe, expect, it } from 'vitest';
import { renderQr, scanUrl } from './qr-code.js';

const URL = scanUrl(
  'https://dpp.example.com',
  '7c9e6679-7425-40de-944b-e07fc1f90ae7',
);

/** A PNG's width, from its IHDR header. */
const pngWidth = (png: Buffer) => png.readUInt32BE(16);

describe('scanUrl', () => {
  it('points at the scan address, not the page itself', () => {
    expect(URL).toBe(
      'https://dpp.example.com/q/7c9e6679-7425-40de-944b-e07fc1f90ae7',
    );
  });
});

describe('renderQr', () => {
  it('draws an SVG, dark on white, the same every time', async () => {
    const first = await renderQr(URL, 'svg', 2);
    const second = await renderQr(URL, 'svg', 2);

    expect(first.contentType).toBe('image/svg+xml');
    expect(String(first.body)).toMatch(/^<svg[^>]*viewBox/);
    expect(String(first.body)).toContain('#090709');
    expect(second.body).toEqual(first.body);
  });

  it('draws a 1024 px PNG', async () => {
    const { contentType, body } = await renderQr(URL, 'png', 4);

    expect(contentType).toBe('image/png');
    expect(Buffer.isBuffer(body)).toBe(true);
    expect((body as Buffer).subarray(1, 4).toString()).toBe('PNG');
    expect(pngWidth(body as Buffer)).toBe(1024);
  });

  it('corrects errors at level Q (about 25%), so a scuffed label still scans', async () => {
    const svg = String((await renderQr(URL, 'svg', 0)).body);
    const modules = Number(/viewBox="0 0 (\d+) \d+"/.exec(svg)?.[1]);
    const sizeAt = (errorCorrectionLevel: 'M' | 'Q') =>
      QRCode.create(URL, { errorCorrectionLevel }).modules.size;

    // A higher level needs a bigger code for the same address: 41 modules, not 33.
    expect(sizeAt('Q')).not.toBe(sizeAt('M'));
    expect(modules).toBe(sizeAt('Q'));
  });

  it('leaves a wider quiet zone for print', async () => {
    const screen = String((await renderQr(URL, 'svg', 2)).body);
    const print = String((await renderQr(URL, 'svg', 4)).body);
    const size = (svg: string) =>
      Number(/viewBox="0 0 (\d+) \d+"/.exec(svg)?.[1]);
    expect(size(print) - size(screen)).toBe(4);
  });
});
