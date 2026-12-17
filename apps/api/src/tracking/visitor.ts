import { isIP } from 'node:net';
import type { Request } from 'express';
import type { ClientHints } from './user-agent.js';

/** What a request tells about who opened a passport. */
export interface Visitor {
  /** The client's address: behind the web app's proxy, from X-Forwarded-For (TRUST_PROXY). */
  ip: string | null;
  userAgent: string | null;
  /** The browser's preferred language, e.g. "it-IT". */
  language: string | null;
  /** The platform Client Hints, which tell Windows 11 from 10 (parseUserAgent). */
  clientHints: ClientHints;
}

export function visitorOf(request: Request): Visitor {
  const ip = request.ip ?? '';
  return {
    ip: isIP(ip) ? ip : null,
    userAgent: request.get('user-agent')?.slice(0, 512) || null,
    language: preferredLanguage(request.get('accept-language')),
    clientHints: {
      platform: request.get('sec-ch-ua-platform')?.slice(0, 64) || null,
      platformVersion:
        request.get('sec-ch-ua-platform-version')?.slice(0, 64) || null,
    },
  };
}

/**
 * The language a browser prefers, from its Accept-Language header:
 * "it-IT,it;q=0.9,en;q=0.8" → "it-IT". The highest q wins (the first on a
 * tie); "*", q=0 and malformed tags are skipped.
 */
export function preferredLanguage(header: string | undefined): string | null {
  if (!header) return null;
  let best: { tag: string; q: number } | null = null;
  for (const part of header.split(',')) {
    const [range = '', ...params] = part.split(';').map((s) => s.trim());
    const tag = normalizeTag(range);
    const qParam = params.find((p) => p.startsWith('q='));
    const q = qParam ? Number(qParam.slice(2)) : 1;
    if (!tag || !(q > 0 && q <= 1)) continue;
    if (!best || q > best.q) best = { tag, q };
  }
  return best?.tag ?? null;
}

/**
 * The country in a language tag, if it names one: "it-IT" → "IT",
 * "zh-Hant-TW" → "TW"; "en" and "es-419" (a region of the world) → null.
 */
export function regionOf(tag: string): string | null {
  return (
    tag
      .split('-')
      .slice(1)
      .find((subtag) => /^[A-Z]{2}$/.test(subtag)) ?? null
  );
}

/**
 * A well-formed tag of 35 characters at most, in its usual case: "IT-it" →
 * "it-IT", "zh-hant-tw" → "zh-Hant-TW". Otherwise null.
 */
function normalizeTag(tag: string): string | null {
  if (tag.length > 35 || !/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(tag)) {
    return null;
  }
  const [language = '', ...subtags] = tag.split('-');
  return [
    language.toLowerCase(),
    ...subtags.map((subtag) => {
      if (subtag.length === 2) return subtag.toUpperCase();
      if (subtag.length === 4 && /^[A-Za-z]+$/.test(subtag)) {
        return subtag.charAt(0).toUpperCase() + subtag.slice(1).toLowerCase();
      }
      return subtag.toLowerCase();
    }),
  ].join('-');
}
