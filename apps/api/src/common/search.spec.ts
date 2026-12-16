import {
  containsPattern,
  prefixTsQuery,
  searchTerms,
  searchTextSchema,
} from './search.js';

describe('searchTextSchema', () => {
  it('trims the text and treats blank as no search', () => {
    expect(searchTextSchema.parse('  shell ')).toBe('shell');
    expect(searchTextSchema.parse('   ')).toBeUndefined();
    expect(searchTextSchema.parse(undefined)).toBeUndefined();
  });

  it('refuses more than 100 characters', () => {
    expect(searchTextSchema.safeParse('x'.repeat(101)).success).toBe(false);
  });
});

describe('searchTerms', () => {
  it('splits on anything that is not a letter or a digit, lowercased', () => {
    expect(searchTerms('NVK-JKT 2041')).toEqual(['nvk', 'jkt', '2041']);
  });

  it('keeps letters beyond ASCII', () => {
    expect(searchTerms('Bodø Tromsø')).toEqual(['bodø', 'tromsø']);
  });

  it('drops repeats and keeps at most 8 words', () => {
    expect(searchTerms('a a b')).toEqual(['a', 'b']);
    expect(searchTerms('1 2 3 4 5 6 7 8 9 10')).toHaveLength(8);
  });
});

describe('prefixTsQuery', () => {
  it('matches every word as a prefix', () => {
    expect(prefixTsQuery('fjell 40l')).toBe('fjell:* & 40l:*');
  });

  it('never passes the query syntax through', () => {
    expect(prefixTsQuery("shell' | !(x):*")).toBe('shell:* & x:*');
  });

  it('is null without words', () => {
    expect(prefixTsQuery('-- !')).toBeNull();
  });
});

describe('containsPattern', () => {
  it('wraps the text in wildcards', () => {
    expect(containsPattern('JKT-20')).toBe('%JKT-20%');
  });

  it('takes %, _ and backslash literally', () => {
    expect(containsPattern('100%_a\\b')).toBe('%100\\%\\_a\\\\b%');
  });
});
