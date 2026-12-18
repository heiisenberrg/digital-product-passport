import { describe, expect, it } from 'vitest';
import { DOCUMENT_KINDS, DOCUMENT_NAMES, documentName } from './api';
import { SECTIONS, sectionLabel } from './sections';

// SECTIONS and DOCUMENT_NAMES keep their English for code that reads them
// directly; the word file holds the same English. This keeps the two equal.
describe('the English kept in code', () => {
  it('matches the word file for each editor section', () => {
    for (const section of SECTIONS) {
      expect(sectionLabel(section.key, 'en')).toBe(section.label);
    }
  });

  it('matches the word file for each document slot', () => {
    for (const kind of DOCUMENT_KINDS) {
      expect(documentName(kind, 'en')).toBe(DOCUMENT_NAMES[kind]);
    }
  });
});

describe('in Italian', () => {
  it('names the sections and the document slots', () => {
    expect(sectionLabel('general', 'it')).toBe('Informazioni generali');
    expect(sectionLabel('sustainability', 'it')).toBe('Sostenibilità');
    expect(documentName('user_manual', 'it')).toBe('Manuale d’uso');
  });
});
