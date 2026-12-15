import {
  breakdown,
  dailyAverage,
  daysEnding,
  peakOf,
  TOP_VALUES,
} from './summaries.js';

describe('breakdown', () => {
  it('names the most frequent values and sums up the rest', () => {
    const result = breakdown(
      [
        { value: 'NO', count: 14 },
        { value: 'IT', count: 28 },
        { value: 'FR', count: 11 },
        { value: 'DE', count: 19 },
        { value: 'AT', count: 5 },
        { value: 'SE', count: 3 },
        { value: null, count: 2 },
      ],
      (code) => ({ IT: 'Italy', DE: 'Germany' })[code] ?? code,
    );

    expect(result.top).toEqual([
      { value: 'IT', label: 'Italy', count: 28 },
      { value: 'DE', label: 'Germany', count: 19 },
      { value: 'NO', label: 'NO', count: 14 },
      { value: 'FR', label: 'FR', count: 11 },
    ]);
    expect(result.others).toEqual({ values: 2, count: 8 });
    expect(result.unknown).toBe(2);
    expect(result.total).toBe(82);
  });

  it('breaks a tie alphabetically and has no others when there are few', () => {
    const result = breakdown([
      { value: 'iOS', count: 3 },
      { value: 'Android', count: 3 },
    ]);
    expect(result.top.map((item) => item.value)).toEqual(['Android', 'iOS']);
    expect(result.others).toEqual({ values: 0, count: 0 });
    expect(result.top.length).toBeLessThanOrEqual(TOP_VALUES);
  });

  it('is empty without scans', () => {
    expect(breakdown([])).toEqual({
      total: 0,
      top: [],
      others: { values: 0, count: 0 },
      unknown: 0,
    });
  });
});

describe('daysEnding', () => {
  it('lists the days up to the last, oldest first, across months and years', () => {
    expect(daysEnding('2027-01-02', 4)).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
  });

  it('keeps calendar days whole over a daylight-saving change', () => {
    expect(daysEnding('2026-03-30', 3)).toEqual([
      '2026-03-28',
      '2026-03-29',
      '2026-03-30',
    ]);
  });
});

describe('peakOf', () => {
  it('is the busiest day, QR and direct together; the latest on a tie', () => {
    expect(
      peakOf([
        { date: '2026-12-11', qr: 3, direct: 1 },
        { date: '2026-12-12', qr: 1, direct: 3 },
        { date: '2026-12-13', qr: 2, direct: 0 },
      ]),
    ).toEqual({ date: '2026-12-12', scans: 4 });
  });

  it('is null without scans', () => {
    expect(peakOf([{ date: '2026-12-13', qr: 0, direct: 0 }])).toBeNull();
  });
});

describe('dailyAverage', () => {
  it('rounds to one decimal', () => {
    expect(dailyAverage(1746, 7)).toBe(249.4);
    expect(dailyAverage(3, 7)).toBe(0.4);
    expect(dailyAverage(0, 30)).toBe(0);
  });
});
