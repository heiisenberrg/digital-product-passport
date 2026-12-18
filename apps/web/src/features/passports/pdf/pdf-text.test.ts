import { describe, expect, it } from 'vitest';
import {
  fileNameFrom,
  generatedLine,
  hardWrap,
  pageOf,
  pdfFileName,
  sustainabilityFigures,
  yesNo,
} from './pdf-text';

describe('pdfFileName', () => {
  it('names the file after the SKU', () => {
    expect(pdfFileName('NVK-JKT-2041', 'en')).toBe('NVK-JKT-2041-passport.pdf');
  });

  it('keeps only what is safe in a file name', () => {
    expect(pdfFileName(' NVK/JKT 2041"x ', 'en')).toBe(
      'NVK-JKT-2041-x-passport.pdf',
    );
    expect(pdfFileName('///', 'en')).toBe('product-passport.pdf');
  });
});

describe('fileNameFrom', () => {
  it('reads the quoted file name of a Content-Disposition header', () => {
    expect(
      fileNameFrom('attachment; filename="NVK-JKT-2041-passport.pdf"'),
    ).toBe('NVK-JKT-2041-passport.pdf');
  });

  it('is null without one', () => {
    expect(fileNameFrom('attachment')).toBeNull();
    expect(fileNameFrom(null)).toBeNull();
  });
});

describe('the footer', () => {
  it('says when, from which version and where', () => {
    expect(
      generatedLine(
        new Date(2026, 11, 13, 9, 30),
        3,
        'https://dpp.example.com/passport/7c9e6679',
        'en',
      ),
    ).toBe(
      'Generated 13 Dec 2026 from passport version 3 · https://dpp.example.com/passport/7c9e6679',
    );
  });

  it('numbers the pages', () => {
    expect(pageOf(1, 2, 'en')).toBe('Page 1 of 2');
  });
});

describe('hardWrap', () => {
  it('cuts text without spaces into lines of a given width', () => {
    expect(hardWrap('7c9e6679-7425-40de-944b-e07fc1f90ae7', 16)).toEqual([
      '7c9e6679-7425-40',
      'de-944b-e07fc1f9',
      '0ae7',
    ]);
  });

  it('leaves short text alone', () => {
    expect(hardWrap('abc', 16)).toEqual(['abc']);
    expect(hardWrap('', 16)).toEqual([]);
  });
});

describe('sustainabilityFigures', () => {
  it('words the four figures as the passport page does', () => {
    expect(
      sustainabilityFigures(
        {
          carbonFootprintKgCo2e: 14.2,
          waterConsumptionLiters: 1234.5,
          recycledContentPct: 76,
          repairabilityScore: 8.4,
          isRecyclable: true,
        },
        'en',
      ),
    ).toEqual([
      { label: 'Carbon footprint', value: '14.2 kg CO₂e' },
      { label: 'Water consumption', value: '1,234.5 litres' },
      { label: 'Recycled material', value: '76%' },
      { label: 'Repairability score', value: '8.4 / 10' },
    ]);
  });

  it('says when one is missing', () => {
    const [carbon] = sustainabilityFigures(
      {
        carbonFootprintKgCo2e: null,
        waterConsumptionLiters: null,
        recycledContentPct: null,
        repairabilityScore: null,
        isRecyclable: null,
      },
      'en',
    );
    expect(carbon?.value).toBe('Not filled in yet');
  });
});

describe('yesNo', () => {
  it('answers yes, no, or not stated', () => {
    expect(yesNo(true, 'en')).toBe('Yes');
    expect(yesNo(false, 'en')).toBe('No');
    expect(yesNo(null, 'en')).toBe('Not stated');
  });
});

describe('the PDF’s words in Italian', () => {
  it('names the file, the footer and the pages in Italian', () => {
    expect(pdfFileName('NVK-JKT-2041', 'it')).toBe(
      'NVK-JKT-2041-passaporto.pdf',
    );
    expect(
      generatedLine(
        new Date(2026, 11, 13, 9, 30),
        3,
        'https://dpp.example.com/passport/7c9e6679',
        'it',
      ),
    ).toBe(
      'Generato il 13 dic 2026 dalla versione 3 del passaporto · https://dpp.example.com/passport/7c9e6679',
    );
    expect(pageOf(1, 2, 'it')).toBe('Pagina 1 di 2');
  });

  it.each([
    [8, 'Generato l’8 dic 2026'],
    [11, 'Generato l’11 dic 2026'],
    [1, 'Generato l’1 dic 2026'],
  ])('elides the article before day %i', (day, start) => {
    expect(
      generatedLine(new Date(2026, 11, day, 9, 30), 3, 'https://x', 'it'),
    ).toBe(`${start} dalla versione 3 del passaporto · https://x`);
  });

  it('words the figures with Italian numbers and units', () => {
    expect(
      sustainabilityFigures(
        {
          carbonFootprintKgCo2e: 14.2,
          waterConsumptionLiters: 1234.5,
          recycledContentPct: 76,
          repairabilityScore: null,
          isRecyclable: true,
        },
        'it',
      ),
    ).toEqual([
      { label: 'Impronta di carbonio', value: '14,2 kg CO₂e' },
      { label: 'Consumo di acqua', value: '1.234,5 litri' },
      { label: 'Materiale riciclato', value: '76%' },
      { label: 'Indice di riparabilità', value: 'Non ancora compilato' },
    ]);
  });

  it('answers sì, no, or non indicato', () => {
    expect(yesNo(true, 'it')).toBe('Sì');
    expect(yesNo(false, 'it')).toBe('No');
    expect(yesNo(null, 'it')).toBe('Non indicato');
  });
});
