import { COUNTRIES } from './countries.js';

// The database rejects a malformed code, but not a duplicate or a missing country:
// the seed would just upsert the same row twice. These checks catch a bad edit early.
describe('COUNTRIES', () => {
  const codes = COUNTRIES.map((country) => country.code);

  it('lists the 249 ISO 3166-1 codes, each once, in alphabetical order', () => {
    expect(codes).toHaveLength(249);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).toEqual([...codes].sort());
  });

  it('uses two capital letters for every code and gives every country a name', () => {
    for (const country of COUNTRIES) {
      expect(country.code).toMatch(/^[A-Z]{2}$/);
      expect(country.name.trim()).not.toBe('');
    }
  });
});
