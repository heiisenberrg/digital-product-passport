import type { Prisma } from '../../src/generated/prisma/client.js';
import { parseUserAgent } from '../../src/tracking/user-agent.js';
import {
  ENGLISH_SHARE,
  QR_SHARE,
  SCAN_COUNTRIES,
  SCAN_DEVICES,
  SCANS_PER_DAY,
} from '../data/demo.js';

const HOUR = 60 * 60 * 1000;

/** How busy each hour of the day is, local time: quiet at night, busiest in the evening. */
const HOUR_WEIGHTS: readonly number[] = [
  0.3, 0.2, 0.1, 0.1, 0.1, 0.2, 0.5, 1.1, 1.6, 2, 2.2, 2.4, 2.6, 2.4, 2.2, 2.2,
  2.4, 2.8, 3.1, 3, 2.6, 1.9, 1.1, 0.6,
];

/** A small, seeded random number generator (mulberry32): the same demo every time. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One of the items, each as likely as its weight. */
export function pick<T>(
  items: readonly T[],
  weight: (item: T) => number,
  random: () => number,
): T {
  const total = items.reduce((sum, item) => sum + weight(item), 0);
  let left = random() * total;
  for (const item of items) {
    left -= weight(item);
    if (left < 0) return item;
  }
  const last = items.at(-1);
  if (last === undefined) throw new Error('Nothing to pick from.');
  return last;
}

export interface ScannedPassport {
  id: string;
  /** Its share of the scans, relative to the others'. */
  weight: number;
  /** Nobody scans a passport before it exists. */
  firstPublishedAt: Date;
}

type DemoScan = Prisma.ScanEventCreateManyInput & { occurredAt: Date };

/**
 * About 600 scans over the days given: SCANS_PER_DAY a day, at local hours
 * weighted like a real audience's, none after `now` (today's stop there) and
 * none of a passport before it was published. `dayStarts` are local
 * midnights, oldest first, one per entry of SCANS_PER_DAY. Oldest first.
 */
export function demoScans(input: {
  organizationId: string;
  passports: readonly ScannedPassport[];
  dayStarts: readonly Date[];
  now: Date;
  random: () => number;
}): DemoScan[] {
  const { organizationId, passports, dayStarts, now, random } = input;
  const events: DemoScan[] = [];
  const hours = HOUR_WEIGHTS.map((weight, hour) => ({ hour, weight }));

  dayStarts.forEach((start, day) => {
    // A day can be 23 or 25 hours long: nothing spills into the next.
    const end = dayStarts[day + 1] ?? new Date(start.getTime() + 24 * HOUR);
    const count = SCANS_PER_DAY[day] ?? 0;
    for (let index = 0; index < count; index += 1) {
      const { hour } = pick(hours, (item) => item.weight, random);
      const occurredAt = new Date(start.getTime() + (hour + random()) * HOUR);
      if (occurredAt >= end || occurredAt > now) continue;
      const published = passports.filter(
        (passport) => passport.firstPublishedAt <= occurredAt,
      );
      if (published.length === 0) continue;
      const passport = pick(published, (item) => item.weight, random);
      const source = random() < QR_SHARE ? 'QR' : 'DIRECT';
      const device = pick(
        SCAN_DEVICES,
        (item) => (source === 'QR' ? item.qrWeight : item.directWeight),
        random,
      );
      const country = pick(SCAN_COUNTRIES, (item) => item.weight, random);
      const english = country.code === 'US' ? 'en-US' : 'en-GB';
      const language =
        random() < ENGLISH_SHARE
          ? english
          : pick(country.languages, () => 1, random);
      events.push({
        organizationId,
        passportId: passport.id,
        source,
        occurredAt,
        userAgent: device.userAgent,
        ...parseUserAgent(device.userAgent),
        language,
        countryCode: country.code,
      });
    }
  });

  return events.sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
}
