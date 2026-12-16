import { describe, expect, it } from 'vitest';
import { highlightParts, searchWords } from './highlight';

describe('searchWords', () => {
  it('keeps letters and digits, lowercased, once each', () => {
    expect(searchWords('NVK-JKT 2041 jkt')).toEqual(['nvk', 'jkt', '2041']);
    expect(searchWords('  —  ')).toEqual([]);
    expect(searchWords('Bodø')).toEqual(['bodø']);
  });
});

describe('highlightParts', () => {
  it('marks every place a word occurs, ignoring case', () => {
    expect(highlightParts('Lyngen Softshell Pants', 'SHELL')).toEqual([
      { text: 'Lyngen Soft', match: false },
      { text: 'shell', match: true },
      { text: ' Pants', match: false },
    ]);
    expect(highlightParts('NVK-JKT-2041', 'jkt 20')).toEqual([
      { text: 'NVK-', match: false },
      { text: 'JKT', match: true },
      { text: '-', match: false },
      { text: '20', match: true },
      { text: '41', match: false },
    ]);
  });

  it('joins overlapping and adjacent matches', () => {
    expect(highlightParts('Fjellvind', 'fjell vind')).toEqual([
      { text: 'Fjellvind', match: true },
    ]);
    expect(highlightParts('aaa', 'aa')).toEqual([{ text: 'aaa', match: true }]);
  });

  it('leaves the text whole without words or a match', () => {
    expect(highlightParts('Trail Gloves', '')).toEqual([
      { text: 'Trail Gloves', match: false },
    ]);
    expect(highlightParts('Trail Gloves', 'tent')).toEqual([
      { text: 'Trail Gloves', match: false },
    ]);
    expect(highlightParts('', 'tent')).toEqual([{ text: '', match: false }]);
  });
});
