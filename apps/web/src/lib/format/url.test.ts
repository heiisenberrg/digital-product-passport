import { describe, expect, it } from 'vitest';
import { withoutScheme } from './url';

describe('withoutScheme', () => {
  it('drops http and https, and nothing else', () => {
    expect(withoutScheme('https://dpp.example.com/passport/1')).toBe(
      'dpp.example.com/passport/1',
    );
    expect(withoutScheme('http://localhost:3000/passport/1')).toBe(
      'localhost:3000/passport/1',
    );
    expect(withoutScheme('dpp.example.com/x?u=https://a')).toBe(
      'dpp.example.com/x?u=https://a',
    );
  });
});
