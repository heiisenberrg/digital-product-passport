import { describe, expect, it } from 'vitest';
import { liveShare, weekBars, weekChange } from './figures';

describe('weekChange', () => {
  it('compares with the week before, to one decimal', () => {
    expect(weekChange(1746, 1475)).toBe('+18.4%');
    expect(weekChange(90, 93)).toBe('−3.2%');
    expect(weekChange(40, 4)).toBe('+900.0%');
    expect(weekChange(2500, 100)).toBe('+2,400.0%');
  });

  it('says 0% when nothing changed, even after rounding', () => {
    expect(weekChange(50, 50)).toBe('0%');
    expect(weekChange(10_001, 10_000)).toBe('0%');
  });

  it('has nothing to compare with after a week without views', () => {
    expect(weekChange(12, 0)).toBeNull();
    expect(weekChange(0, 0)).toBeNull();
  });
});

describe('liveShare', () => {
  it('is a whole percentage, 0 for an empty catalogue', () => {
    expect(liveShare(8, 12)).toBe(67);
    expect(liveShare(31, 48)).toBe(65);
    expect(liveShare(0, 0)).toBe(0);
  });
});

describe('weekBars', () => {
  const day = (date: string, qr: number, direct = 0) => ({ date, qr, direct });

  it('sizes the bars by the busiest day and marks it and today', () => {
    const bars = weekBars([
      day('2026-12-08', 150, 62),
      day('2026-12-09', 300, 34),
      day('2026-12-14', 60, 26),
    ]);
    expect(bars.map((bar) => bar.scans)).toEqual([212, 334, 86]);
    expect(bars[0]?.fraction).toBeCloseTo(212 / 334);
    expect(bars[1]).toMatchObject({ fraction: 1, peak: true, today: false });
    expect(bars[2]).toMatchObject({ peak: false, today: true });
  });

  it('gives a tie to the latest day, and no peak without scans', () => {
    expect(
      weekBars([day('2026-12-13', 5), day('2026-12-14', 5)]).map(
        (bar) => bar.peak,
      ),
    ).toEqual([false, true]);
    const empty = weekBars([day('2026-12-13', 0), day('2026-12-14', 0)]);
    expect(empty.every((bar) => !bar.peak && bar.fraction === 0)).toBe(true);
  });
});
