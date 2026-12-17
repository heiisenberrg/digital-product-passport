import sharp from 'sharp';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PASSPORT } from '@/test/fixtures';
import { renderPassportPdf } from './render-passport-pdf';

// A guard for the build (a Client Component may not import it); a test may.
vi.mock('server-only', () => ({}));

let png: Buffer;

beforeAll(async () => {
  png = await sharp({
    create: {
      width: 64,
      height: 64,
      channels: 3,
      background: { r: 200, g: 60, b: 40 },
    },
  })
    .png()
    .toBuffer();
  vi.stubEnv('API_INTERNAL_URL', 'http://api.internal');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('renderPassportPdf', () => {
  it('asks the API for its pictures as the visitor, so they count against them', async () => {
    const fetched = vi.fn<
      (url: string, init?: RequestInit) => Promise<Response>
    >(() =>
      Promise.resolve(
        new Response(new Uint8Array(png), {
          headers: { 'Content-Type': 'image/png' },
        }),
      ),
    );
    // The API is this stand-in; react-pdf's own loads (its layout engine)
    // go to the real fetch.
    const realFetch = globalThis.fetch;
    vi.stubGlobal('fetch', (url: RequestInfo | URL, init?: RequestInit) =>
      String(url).startsWith('http://api.internal/')
        ? fetched(String(url), init)
        : realFetch(url, init),
    );

    await renderPassportPdf(
      PASSPORT,
      new Date('2026-12-16T10:00:00Z'),
      'en',
      '198.51.100.7, 203.0.113.9',
    );

    expect(fetched).toHaveBeenCalled();
    for (const [url, init] of fetched.mock.calls) {
      expect(url).toMatch(/^http:\/\/api\.internal\/passport\//);
      expect(new Headers(init?.headers).get('X-Forwarded-For')).toBe(
        '198.51.100.7, 203.0.113.9',
      );
    }
  });
});
