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
 * A user agent read with ua-parser-js 1 (MIT; version 2 is AGPL), named the
 * way the analytics page shows it: "Chrome Mobile" for Chrome on a phone or
 * tablet (ua-parser says plain "Chrome"), "macOS" for "Mac OS", and the
 * browser's major version only. Windows 11 still sends "Windows NT 10.0", so
 * it reads as Windows 10.
 */
export function parseUserAgent(
  userAgent: string | null | undefined,
): ParsedUserAgent {
  if (!userAgent) return UNKNOWN;
  const { browser, os, device } = new UAParser(userAgent).getResult();
  const handheld = device.type === 'mobile' || device.type === 'tablet';
  const browserName =
    browser.name === 'Chrome' && handheld ? 'Chrome Mobile' : browser.name;
  const osName = os.name === 'Mac OS' ? 'macOS' : os.name;
  return {
    browser: fit(browserName, 64),
    browserVersion: fit(browser.major, 32),
    os: fit(osName, 64),
    osVersion: fit(os.version, 32),
    deviceType: deviceTypeOf(device.type, osName),
  };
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
