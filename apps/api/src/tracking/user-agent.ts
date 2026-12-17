import { UAParser } from 'ua-parser-js';
import type { DeviceType } from '../generated/prisma/enums.js';

/** What a scan records about the visitor's browser, parsed from its user agent. */
export interface ParsedUserAgent {
  browser: string | null;
  browserVersion: string | null;
  os: string | null;
  osVersion: string | null;
  deviceType: DeviceType | null;
}

const UNKNOWN: ParsedUserAgent = {
  browser: null,
  browserVersion: null,
  os: null,
  osVersion: null,
  deviceType: null,
};

/**
 * User-Agent Client Hints, as the browser sent them: quoted strings, or null.
 * Chromium sends the platform always, its version only to a site that asked
 * (the passport pages send Accept-CH: Sec-CH-UA-Platform-Version).
 */
export interface ClientHints {
  /** Sec-CH-UA-Platform, e.g. "Windows". */
  platform: string | null;
  /** Sec-CH-UA-Platform-Version, e.g. "15.0.0". */
  platformVersion: string | null;
}

/**
 * A user agent read with ua-parser-js 1 (MIT; version 2 is AGPL), named the
 * way the analytics page shows it: "Chrome Mobile" for Chrome on a phone or
 * tablet (ua-parser says plain "Chrome"), "macOS" for "Mac OS", and the
 * browser's major version only.
 *
 * Windows 11 still sends "Windows NT 10.0": only the Client Hints tell it
 * from Windows 10 (windowsVersionOf). The page's view beacon carries them; a
 * QR scan is the browser's first request to the site, before any page asked
 * for the version, so it carries none and its Windows 11 reads as Windows 10.
 */
export function parseUserAgent(
  userAgent: string | null | undefined,
  hints?: ClientHints,
): ParsedUserAgent {
  if (!userAgent) return UNKNOWN;
  const { browser, os, device } = new UAParser(userAgent).getResult();
  const handheld = device.type === 'mobile' || device.type === 'tablet';
  const browserName =
    browser.name === 'Chrome' && handheld ? 'Chrome Mobile' : browser.name;
  const osName = os.name === 'Mac OS' ? 'macOS' : os.name;
  const osVersion =
    osName === 'Windows' && hints
      ? (windowsVersionOf(hints) ?? os.version)
      : os.version;
  return {
    browser: fit(browserName, 64),
    browserVersion: fit(browser.major, 32),
    os: fit(osName, 64),
    osVersion: fit(osVersion, 32),
    deviceType: deviceTypeOf(device.type, osName),
  };
}

/**
 * Windows' version by Microsoft's rule for the platform version hint: 13 and
 * up is Windows 11, 1 to 10 is Windows 10. Nothing without the hint, or for
 * older Windows (0), which the user agent names itself.
 */
function windowsVersionOf(hints: ClientHints): string | undefined {
  if (unquote(hints.platform) !== 'Windows') return undefined;
  const major = Number.parseInt(unquote(hints.platformVersion) ?? '', 10);
  if (major >= 13) return '11';
  if (major >= 1) return '10';
  return undefined;
}

/** A hint's value without its quotes: "Windows" → Windows. */
function unquote(value: string | null): string | null {
  return value?.replace(/^"(.*)"$/, '$1') ?? null;
}

/**
 * ua-parser names only devices that aren't computers: no type with a known
 * operating system is a desktop; no type and no system (curl, bots) is unknown.
 */
function deviceTypeOf(
  type: string | undefined,
  os: string | undefined,
): DeviceType | null {
  if (type === 'mobile') return 'MOBILE';
  if (type === 'tablet') return 'TABLET';
  if (type) return 'OTHER';
  return os ? 'DESKTOP' : null;
}

/** Null for nothing; otherwise cut to the column's length. */
function fit(value: string | undefined, length: number): string | null {
  return value ? value.slice(0, length) : null;
}
