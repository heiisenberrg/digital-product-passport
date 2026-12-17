import { describe, expect, it } from 'vitest';
import { withArticle } from './italian';
import { messagesFor } from './messages';

describe('withArticle', () => {
  it.each([
    ['1 dic 2026', 'l’1 dic 2026', 'all’1 dic 2026', 'dall’1 dic 2026'],
    ['8 dic 2026', 'l’8 dic 2026', 'all’8 dic 2026', 'dall’8 dic 2026'],
    ['11 dic', 'l’11 dic', 'all’11 dic', 'dall’11 dic'],
  ])(
    'elides before %s, whose number starts with a vowel',
    (day, il, al, dal) => {
      expect(withArticle('il', day)).toBe(il);
      expect(withArticle('al', day)).toBe(al);
      expect(withArticle('dal', day)).toBe(dal);
    },
  );

  it('keeps the article whole before any other day', () => {
    for (const day of ['2', '9', '10', '12', '18', '21', '31']) {
      expect(withArticle('il', `${day} dic`)).toBe(`il ${day} dic`);
    }
    expect(withArticle('al', '10 giu 2027')).toBe('al 10 giu 2027');
    expect(withArticle('dal', '18 mar')).toBe('dal 18 mar');
  });
});

describe('Italian sentences with a date', () => {
  const t = messagesFor('it');

  it('elide the article before the 8th', () => {
    expect(t.catalogue.list.edited('8 dic')).toBe('Modificato l’8 dic');
    expect(t.catalogue.deleted.deletedOn('8 dic 2026')).toBe(
      'Eliminato l’8 dic 2026',
    );
    expect(t.insights.dashboard.expiredOn('8 dic 2026')).toBe(
      'è scaduto l’8 dic 2026.',
    );
    expect(t.passport.list.productDeleted('8 dic 2026')).toBe(
      'Prodotto eliminato l’8 dic 2026',
    );
    expect(t.passport.list.unpublishedOn('8 dic 2026')).toBe(
      'Ritirato l’8 dic 2026',
    );
    expect(t.admin.categories.archivedOn('8 dic 2026')).toBe(
      'Archiviata l’8 dic 2026',
    );
  });

  it('keep it before any other day', () => {
    expect(t.catalogue.list.edited('9 dic')).toBe('Modificato il 9 dic');
    expect(t.admin.categories.archivedOn('9 dic 2026')).toBe(
      'Archiviata il 9 dic 2026',
    );
  });
});
