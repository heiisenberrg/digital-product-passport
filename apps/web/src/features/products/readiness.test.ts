import { describe, expect, it } from 'vitest';
import type { PublishReadiness } from './api';
import {
  blockedItems,
  formatPercent,
  optionalRows,
  requiredRows,
  thingsNeeded,
} from './readiness';

const READY: PublishReadiness = {
  ready: true,
  missing: 0,
  details: { ok: true, missing: [] },
  coverImage: { ok: true },
  sustainability: { ok: true, filled: 5 },
  materials: { ok: true, count: 4, totalPercent: 100 },
  certifications: { count: 3, expired: 1 },
  documents: { count: 3 },
  galleryImages: { count: 5 },
};

/** The design's "blocked" sample: no cover, no figures, materials at 92%. */
const BLOCKED: PublishReadiness = {
  ...READY,
  ready: false,
  missing: 3,
  coverImage: { ok: false },
  sustainability: { ok: false, filled: 0 },
  materials: { ok: false, count: 4, totalPercent: 92 },
};

describe('thingsNeeded', () => {
  it('counts in words, singular for one', () => {
    expect(thingsNeeded(3, 'en')).toBe('3 things needed to publish');
    expect(thingsNeeded(1, 'en')).toBe('1 thing needed to publish');
  });
});

describe('formatPercent', () => {
  it('drops trailing zeros but keeps hundredths', () => {
    expect(formatPercent(92, 'en')).toBe('92%');
    expect(formatPercent(99.5, 'en')).toBe('99.5%');
    expect(formatPercent(33.33, 'en')).toBe('33.33%');
  });
});

describe('requiredRows', () => {
  it('notes what is missing, as the design’s blocked rail does', () => {
    expect(
      requiredRows(BLOCKED, 'en').map(({ label, ok, note }) => [
        label,
        ok,
        note,
      ]),
    ).toEqual([
      ['Name, SKU, serial number, category', true, ''],
      ['Description, production date, country of origin', true, ''],
      ['Cover image', false, 'Missing'],
      ['Sustainability · all 5 fields', false, '0 of 5'],
      ['Materials total 100%', false, '92%'],
    ]);
  });

  it('calls materials optional when there are none', () => {
    const row = requiredRows(
      {
        ...READY,
        materials: { ok: true, count: 0, totalPercent: 0 },
      },
      'en',
    ).at(-1);
    expect(row).toMatchObject({ ok: true, note: 'None added · optional' });
  });
});

describe('optionalRows', () => {
  it('counts each, warning about expired certifications', () => {
    expect(optionalRows(READY, 'en')).toEqual([
      {
        label: 'Certifications · 3',
        section: 'certifications',
        warn: true,
        note: '1 expired',
      },
      {
        label: 'Documents · 3 of 3',
        section: 'documents',
        warn: false,
        note: '',
      },
      { label: 'Gallery images', section: 'images', warn: false, note: '5' },
    ]);
  });

  it('says None for a new product', () => {
    const empty = {
      ...READY,
      certifications: { count: 0, expired: 0 },
      documents: { count: 0 },
      galleryImages: { count: 0 },
    };
    expect(
      optionalRows(empty, 'en').map((row) => [row.label, row.note]),
    ).toEqual([
      ['Certifications', 'None'],
      ['Documents', 'None'],
      ['Gallery images', 'None'],
    ]);
  });
});

describe('blockedItems', () => {
  it('lists only what is missing, with the tab to fix it', () => {
    expect(blockedItems(BLOCKED, 'en')).toEqual([
      { label: 'Cover image', section: 'images' },
      {
        label: 'Sustainability · all 5 fields (now 0 of 5)',
        section: 'sustainability',
      },
      { label: 'Materials total 100% (now 92%)', section: 'materials' },
    ]);
  });

  it('names the missing details in a sentence', () => {
    const items = blockedItems(
      {
        ...READY,
        details: {
          ok: false,
          missing: ['description', 'productionDate', 'originCountry'],
        },
      },
      'en',
    );
    expect(items).toEqual([
      {
        label: 'Description, production date and country of origin',
        section: 'general',
      },
    ]);
  });
});

describe('in Italian', () => {
  it('counts what is needed, singular for one', () => {
    expect(thingsNeeded(3, 'it')).toBe('Mancano 3 elementi per pubblicare');
    expect(thingsNeeded(1, 'it')).toBe('Manca 1 elemento per pubblicare');
  });

  it('writes a percentage with a decimal comma', () => {
    expect(formatPercent(92, 'it')).toBe('92%');
    expect(formatPercent(99.5, 'it')).toBe('99,5%');
  });

  it('notes what is missing in the rail', () => {
    expect(
      requiredRows(BLOCKED, 'it').map(({ label, note }) => [label, note]),
    ).toEqual([
      ['Nome, SKU, numero di serie, categoria', ''],
      ['Descrizione, data di produzione, paese di origine', ''],
      ['Immagine di copertina', 'Mancante'],
      ['Sostenibilità · tutti e 5 i campi', '0 su 5'],
      ['Materiali · totale 100%', '92%'],
    ]);
  });

  it('agrees "none" and "expired" with what they count', () => {
    expect(
      optionalRows(READY, 'it').map((row) => [row.label, row.note]),
    ).toEqual([
      ['Certificazioni · 3', '1 scaduta'],
      ['Documenti · 3 su 3', ''],
      ['Immagini della galleria', '5'],
    ]);
    const empty = {
      ...READY,
      certifications: { count: 0, expired: 0 },
      documents: { count: 0 },
      galleryImages: { count: 0 },
    };
    expect(optionalRows(empty, 'it').map((row) => row.note)).toEqual([
      'Nessuna',
      'Nessuno',
      'Nessuna',
    ]);
  });

  it('names the missing details with "e"', () => {
    const items = blockedItems(
      {
        ...BLOCKED,
        details: { ok: false, missing: ['description', 'originCountry'] },
        materials: { ok: false, count: 4, totalPercent: 92.5 },
      },
      'it',
    );
    expect(items.map((item) => item.label)).toEqual([
      'Descrizione e paese di origine',
      'Immagine di copertina',
      'Sostenibilità · tutti e 5 i campi (ora 0 su 5)',
      'Materiali · totale 100% (ora 92,5%)',
    ]);
  });
});
