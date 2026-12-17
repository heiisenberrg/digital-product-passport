import type { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { Env } from '../config/env.schema.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { type GeoLocator, mockCountry } from './geo-locator.js';
import { TrackingService } from './tracking.service.js';
import { parseUserAgent } from './user-agent.js';
import { preferredLanguage, regionOf, visitorOf } from './visitor.js';

const UA = {
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
  pixel:
    'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.135 Mobile Safari/537.36',
  samsung:
    'Mozilla/5.0 (Linux; Android 15; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36',
  ipad: 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  windows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15',
};

describe('parseUserAgent', () => {
  it('names phones’ browsers as the analytics page does', () => {
    expect(parseUserAgent(UA.iphone)).toEqual({
      browser: 'Mobile Safari',
      browserVersion: '18',
      os: 'iOS',
      osVersion: '18.2',
      deviceType: 'MOBILE',
    });
    expect(parseUserAgent(UA.pixel)).toMatchObject({
      browser: 'Chrome Mobile',
      browserVersion: '131',
      os: 'Android',
      osVersion: '15',
    });
    expect(parseUserAgent(UA.samsung).browser).toBe('Samsung Internet');
    expect(parseUserAgent(UA.ipad).deviceType).toBe('TABLET');
  });

  it('reads computers as desktops, with macOS spelled as Apple does', () => {
    // Windows 11 sends "Windows NT 10.0" too: without Client Hints, it's 10.
    expect(parseUserAgent(UA.windows)).toEqual({
      browser: 'Chrome',
      browserVersion: '131',
      os: 'Windows',
      osVersion: '10',
      deviceType: 'DESKTOP',
    });
    expect(parseUserAgent(UA.mac)).toMatchObject({
      os: 'macOS',
      deviceType: 'DESKTOP',
    });
  });

  it('tells Windows 11 from 10 by the Client Hints the page asked for', () => {
    const windows = (version: string | null) => ({
      platform: '"Windows"',
      platformVersion: version === null ? null : `"${version}"`,
    });
    // Microsoft's rule: platform version 13 and up is 11, 1 to 10 is 10.
    expect(parseUserAgent(UA.windows, windows('15.0.0')).osVersion).toBe('11');
    expect(parseUserAgent(UA.windows, windows('13.0.0')).osVersion).toBe('11');
    expect(parseUserAgent(UA.windows, windows('10.0.0')).osVersion).toBe('10');
    expect(parseUserAgent(UA.windows, windows('1.0.0')).osVersion).toBe('10');
    // No version (not asked for), or hints about another system: the user agent's.
    expect(parseUserAgent(UA.windows, windows(null)).osVersion).toBe('10');
    expect(
      parseUserAgent(UA.windows, {
        platform: '"macOS"',
        platformVersion: '"15.0.0"',
      }).osVersion,
    ).toBe('10');
  });

  it('knows nothing about curl, or no user agent', () => {
    const unknown = {
      browser: null,
      browserVersion: null,
      os: null,
      osVersion: null,
      deviceType: null,
    };
    expect(parseUserAgent('curl/8.7.1')).toEqual(unknown);
    expect(parseUserAgent(undefined)).toEqual(unknown);
  });
});

describe('preferredLanguage', () => {
  it('takes the first language unless another has a higher q', () => {
    expect(preferredLanguage('it-IT,it;q=0.9,en;q=0.8')).toBe('it-IT');
    expect(preferredLanguage('en;q=0.5, de-AT;q=0.9')).toBe('de-AT');
    expect(preferredLanguage('fr;q=0.7, es;q=0.7')).toBe('fr');
  });

  it('writes tags in their usual case', () => {
    expect(preferredLanguage('IT-it')).toBe('it-IT');
    expect(preferredLanguage('zh-hant-tw')).toBe('zh-Hant-TW');
    expect(preferredLanguage('es-419')).toBe('es-419');
  });

  it('skips wildcards, q=0 and what isn’t a language tag', () => {
    expect(preferredLanguage('*;q=1, en-GB;q=0.5')).toBe('en-GB');
    expect(preferredLanguage('de;q=0, en')).toBe('en');
    expect(preferredLanguage('<script>, x')).toBeNull();
    expect(preferredLanguage('')).toBeNull();
    expect(preferredLanguage(undefined)).toBeNull();
  });
});

describe('regionOf', () => {
  it('finds a country subtag, not a script or a world region', () => {
    expect(regionOf('it-IT')).toBe('IT');
    expect(regionOf('zh-Hant-TW')).toBe('TW');
    expect(regionOf('en')).toBeNull();
    expect(regionOf('es-419')).toBeNull();
  });
});

describe('mockCountry', () => {
  const codes = ['AT', 'DE', 'GB', 'IT', 'PT'];

  it('takes the country from the browser’s language when it names a known one', () => {
    expect(mockCountry({ ip: '203.0.113.7', language: 'it-IT' }, codes)).toBe(
      'IT',
    );
    expect(mockCountry({ ip: null, language: 'de-AT' }, codes)).toBe('AT');
  });

  it('otherwise places an address on a known country, the same one every time', () => {
    const first = mockCountry({ ip: '203.0.113.7', language: 'en' }, codes);
    expect(codes).toContain(first);
    expect(mockCountry({ ip: '203.0.113.7', language: null }, codes)).toBe(
      first,
    );
    // An unknown region falls back to the address.
    expect(mockCountry({ ip: '203.0.113.7', language: 'fr-FR' }, codes)).toBe(
      first,
    );
  });

  it('can’t place loopback, private or missing addresses', () => {
    for (const ip of [
      '127.0.0.1',
      '::1',
      '::ffff:127.0.0.1',
      '10.1.2.3',
      '192.168.1.20',
      '172.20.0.5',
      'fd00::1',
    ]) {
      expect(mockCountry({ ip, language: 'en' }, codes)).toBeNull();
    }
    expect(mockCountry({ ip: null, language: null }, codes)).toBeNull();
  });
});

describe('a direct visit from Windows 11', () => {
  // What Chrome sends once the passport page asked for the version (Accept-CH).
  const headers: Record<string, string> = {
    'user-agent': UA.windows,
    'sec-ch-ua-platform': '"Windows"',
    'sec-ch-ua-platform-version': '"15.0.0"',
  };
  const request = {
    ip: '203.0.113.7',
    get: (name: string) => headers[name.toLowerCase()],
  } as unknown as Request;

  it('keeps the request’s platform hints with the visitor', () => {
    expect(visitorOf(request).clientHints).toEqual({
      platform: '"Windows"',
      platformVersion: '"15.0.0"',
    });
  });

  it('is recorded as Windows 11', async () => {
    const create = vi.fn().mockResolvedValue({});
    const prisma = {
      passport: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'passport-1',
          organizationId: 'org-1',
          status: 'PUBLISHED',
          currentVersionId: 'version-1',
        }),
      },
      scanEvent: { create },
    } as unknown as PrismaService;
    const geo = {
      countryOf: () => Promise.resolve(null),
    } as unknown as GeoLocator;
    const config = {
      get: () => 'http://localhost:3000',
    } as unknown as ConfigService<Env, true>;
    const tracking = new TrackingService(prisma, geo, config);

    await tracking.recordView('passport-1', visitorOf(request));

    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        source: 'DIRECT',
        os: 'Windows',
        osVersion: '11',
      }),
    });
  });
});
