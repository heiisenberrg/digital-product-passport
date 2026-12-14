import {
  formatPercent,
  overTotalError,
  totalHundredths,
} from './material-rules.js';

describe('totalHundredths', () => {
  it('adds two-decimal percentages exactly', () => {
    expect(totalHundredths([33.33, 33.33, 33.34])).toBe(10_000);
    expect(totalHundredths([0.1, 0.2])).toBe(30);
  });

  it('is 0 for no materials', () => {
    expect(totalHundredths([])).toBe(0);
  });
});

describe('formatPercent', () => {
  it('drops trailing zeros', () => {
    expect(formatPercent(10_800)).toBe('108%');
    expect(formatPercent(9_950)).toBe('99.5%');
    expect(formatPercent(10_001)).toBe('100.01%');
  });
});

describe('overTotalError', () => {
  it('accepts a total of exactly 100%', () => {
    expect(overTotalError([62, 18, 14, 4, 2])).toBeNull();
  });

  it('accepts a total under 100%: a draft can be unfinished', () => {
    expect(overTotalError([62, 18, 6, 4, 2])).toBeNull();
  });

  it('accepts no materials', () => {
    expect(overTotalError([])).toBeNull();
  });

  it('refuses a total over 100%, saying by how much', () => {
    expect(overTotalError([62, 18, 22, 4, 2])).toBe(
      'The total is 108%. Bring it down to 100% to save the list.',
    );
  });

  it('refuses a total just over 100%', () => {
    expect(overTotalError([50, 50.01])).toBe(
      'The total is 100.01%. Bring it down to 100% to save the list.',
    );
  });
});
