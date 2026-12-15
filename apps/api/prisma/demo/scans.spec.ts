import { QR_SHARE, SCANS_PER_DAY } from '../data/demo.js';
import { demoScans, pick, seededRandom } from './scans.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** 14 UTC midnights, the last on 14 Dec 2026. */
const dayStarts = SCANS_PER_DAY.map(
  (_, index) =>
    new Date(Date.UTC(2026, 11, 14) - (SCANS_PER_DAY.length - 1 - index) * DAY),
);
const lastDay = dayStarts.at(-1) ?? new Date(0);

const passports = [
  {
    id: 'jacket',
    weight: 30,
    firstPublishedAt: new Date(Date.UTC(2026, 9, 1)),
  },
  {
    id: 'backpack',
    weight: 20,
    firstPublishedAt: new Date(Date.UTC(2026, 9, 1)),
  },
  // Published on the 10th day: no scans before it.
  { id: 'shoe', weight: 7, firstPublishedAt: dayStarts[9] ?? new Date(0) },
];

function scans(now: Date) {
  return demoScans({
    organizationId: 'org',
    passports,
    dayStarts,
    now,
    random: seededRandom(2041),
  });
}

describe('seededRandom', () => {
  it('gives the same numbers in [0, 1) for the same seed', () => {
    const a = seededRandom(7);
    const b = seededRandom(7);
    const numbers = Array.from({ length: 1000 }, () => a());
    expect(numbers).toEqual(Array.from({ length: 1000 }, () => b()));
    expect(numbers.every((number) => number >= 0 && number < 1)).toBe(true);
    expect(seededRandom(8)()).not.toBe(numbers[0]);
  });
});

describe('pick', () => {
  it('picks as often as the weights say, never a weightless item', () => {
    const random = seededRandom(1);
    const items = ['a', 'b', 'never'];
    const weights: Record<string, number> = { a: 3, b: 1, never: 0 };
    const picked = Array.from({ length: 4000 }, () =>
      pick(items, (item) => weights[item] ?? 0, random),
    );
    const share = picked.filter((item) => item === 'a').length / picked.length;
    expect(share).toBeGreaterThan(0.7);
    expect(share).toBeLessThan(0.8);
    expect(picked).not.toContain('never');
  });
});

describe('demoScans', () => {
  it('makes every day’s scans, about 600, the same each time, oldest first', () => {
    const now = new Date(lastDay.getTime() + DAY - 1);
    const events = scans(now);
    expect(events).toHaveLength(SCANS_PER_DAY.reduce((a, b) => a + b, 0));
    expect(events.length).toBeGreaterThan(550);
    expect(events.length).toBeLessThan(650);
    expect(scans(now)).toEqual(events);
    const times = events.map((event) => event.occurredAt.getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it('stops today at now, and starts each passport at its first publish', () => {
    const now = new Date(lastDay.getTime() + 12 * HOUR);
    const events = scans(now);
    expect(events.every((event) => event.occurredAt <= now)).toBe(true);
    const today = events.filter((event) => event.occurredAt >= lastDay);
    expect(today.length).toBeGreaterThan(0);
    expect(today.length).toBeLessThan(SCANS_PER_DAY.at(-1) ?? 0);

    const shoe = events.filter((event) => event.passportId === 'shoe');
    expect(shoe.length).toBeGreaterThan(0);
    expect(
      shoe.every((event) => event.occurredAt >= (dayStarts[9] ?? now)),
    ).toBe(true);
  });

  it('describes the browsers as the app does, mostly QR scans', () => {
    const events = scans(new Date(lastDay.getTime() + DAY - 1));
    const qr = events.filter((event) => event.source === 'QR').length;
    expect(qr / events.length).toBeGreaterThan(QR_SHARE - 0.08);
    expect(qr / events.length).toBeLessThan(QR_SHARE + 0.08);
    expect(events.map((event) => event.browser)).toContain('Chrome Mobile');
    expect(events[0]).toMatchObject({
      organizationId: 'org',
      userAgent: expect.stringContaining('Mozilla/5.0'),
      browser: expect.any(String),
      os: expect.any(String),
      deviceType: expect.stringMatching(/^(DESKTOP|MOBILE|TABLET)$/),
      language: expect.stringMatching(/^[a-z]{2}-[A-Z]{2}$/),
    });
    expect(events.some((event) => event.countryCode === null)).toBe(true);
  });
});
