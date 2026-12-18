import { describe, expect, it } from 'vitest';
import type { PublicPassport } from '@/features/products/api';
import {
  diffPassports,
  diffWords,
  fileType,
  orderedSections,
  type Piece,
} from './diff';

type Material = PublicPassport['materials'][number];

const file = (id: string, sizeBytes = 655_360) => ({
  url: `/files/${id}`,
  name: `${id}.pdf`,
  contentType: 'application/pdf',
  sizeBytes,
});

const POLYAMIDE: Material = {
  name: 'Recycled polyamide (face fabric)',
  percentage: 60,
  originCountry: null,
  isRecyclable: true,
};
const POLYESTER: Material = {
  name: 'Recycled polyester (lining)',
  percentage: 36,
  originCountry: null,
  isRecyclable: true,
};
const FIGURES = {
  carbonFootprintKgCo2e: 14.2,
  waterConsumptionLiters: 86,
  recycledContentPct: 76,
  repairabilityScore: 8.4,
  isRecyclable: true,
};

/** The design's v2 of the Arctic Trail Shell Jacket, roughly. */
const V2: PublicPassport = {
  preview: false,
  organization: {
    name: 'Nordvik Outdoor',
    website: 'https://nordvik.example',
    brandColor: '#2F3281',
    logo: { url: '/files/logo', altText: 'Nordvik Outdoor' },
  },
  product: {
    name: 'Arctic Trail Shell Jacket',
    sku: 'NVK-JKT-2041',
    serialNumber: 'NV2041-00087',
    description: 'A 3-layer waterproof shell built for multi-day hikes.',
    category: 'Apparel',
    productionDate: '2026-09-14',
    originCountry: { code: 'PT', name: 'Portugal' },
  },
  coverImage: { url: '/files/cover-2', altText: 'Front' },
  gallery: [
    { url: '/files/g1', altText: null },
    { url: '/files/g2', altText: null },
  ],
  materials: [
    POLYAMIDE,
    POLYESTER,
    {
      name: 'PU coating',
      percentage: 4,
      originCountry: null,
      isRecyclable: false,
    },
  ],
  sustainability: FIGURES,
  certifications: [
    {
      name: 'bluesign',
      issuingAuthority: 'bluesign technologies',
      issueDate: '2025-03-01',
      expiryDate: '2027-03-01',
      status: 'valid',
      file: file('bluesign'),
    },
  ],
  documents: [
    { kind: 'user_manual', title: 'User manual', file: file('manual') },
  ],
  passport: null,
};

/** v3: the changes the design's Compare page shows. */
const V3: PublicPassport = {
  ...V2,
  product: {
    ...V2.product,
    description:
      'A 3-layer waterproof, breathable shell built for multi-day treks.',
  },
  coverImage: { url: '/files/cover-3', altText: 'Front' },
  materials: [
    { ...POLYAMIDE, percentage: 62 },
    POLYESTER,
    {
      name: 'Elastane (cuffs)',
      percentage: 2,
      originCountry: null,
      isRecyclable: false,
    },
  ],
  certifications: [
    ...V2.certifications,
    {
      name: 'Global Recycled Standard (GRS)',
      issuingAuthority: 'Textile Exchange',
      issueDate: '2026-06-10',
      expiryDate: '2027-06-09',
      status: 'valid',
      file: file('grs'),
    },
  ],
  documents: [
    ...V2.documents,
    {
      kind: 'technical_datasheet',
      title: 'Technical datasheet',
      file: file('datasheet'),
    },
  ],
};

const runs = (pieces: Piece[], change: Piece['change']) =>
  pieces.filter((piece) => piece.change === change).map((piece) => piece.text);
const side = (pieces: Piece[], without: Piece['change']) =>
  pieces
    .filter((piece) => piece.change !== without)
    .map((piece) => piece.text)
    .join('');

describe('diffWords', () => {
  it('marks added and removed words, keeping the rest', () => {
    const before = 'A 3-layer waterproof shell built for multi-day hikes.';
    const after =
      'A 3-layer waterproof, breathable shell built for multi-day treks.';
    const pieces = diffWords(before, after);
    expect(runs(pieces, 'added')).toEqual([', breathable', 'treks']);
    expect(runs(pieces, 'removed')).toEqual(['hikes']);
    // Each side reads back whole.
    expect(side(pieces, 'removed')).toBe(after);
    expect(side(pieces, 'added')).toBe(before);
  });

  it('reads a rewritten phrase as one removal, then one addition', () => {
    const pieces = diffWords('Wash at 30 degrees.', 'Hand wash only, cold.');
    expect(pieces.map((piece) => piece.change)).toEqual([
      'removed',
      'added',
      'same',
    ]);
    expect(side(pieces, 'removed')).toBe('Hand wash only, cold.');
    expect(side(pieces, 'added')).toBe('Wash at 30 degrees.');
  });

  it('handles text appearing or disappearing entirely', () => {
    expect(diffWords('', 'New text')).toEqual([
      { text: 'New text', change: 'added' },
    ]);
    expect(diffWords('Old text', '')).toEqual([
      { text: 'Old text', change: 'removed' },
    ]);
    expect(diffWords('Same', 'Same')).toEqual([
      { text: 'Same', change: 'same' },
    ]);
  });
});

describe('diffPassports', () => {
  const diff = diffPassports(V2, V3, 'en');

  it('lists each material added, removed or changed, with both totals', () => {
    expect(diff.materials.items).toEqual([
      {
        kind: 'changed',
        name: 'Recycled polyamide (face fabric)',
        changes: [{ label: '', before: '60%', after: '62%' }],
      },
      { kind: 'added', name: 'Elastane (cuffs)', detail: '2%' },
      { kind: 'removed', name: 'PU coating', detail: '4%' },
    ]);
    expect(diff.materials.totals).toEqual({ before: 100, after: 100 });
  });

  it('describes new certifications and documents as the design does', () => {
    expect(diff.certifications).toEqual([
      {
        kind: 'added',
        name: 'Global Recycled Standard (GRS)',
        detail: 'Textile Exchange · valid until 9 Jun 2027',
      },
    ]);
    expect(diff.documents).toEqual([
      { kind: 'added', name: 'Technical datasheet', detail: 'PDF · 640 KB' },
    ]);
  });

  it('notices a replaced cover, and leaves unchanged sections empty', () => {
    expect(diff.images.cover).toEqual({
      kind: 'replaced',
      before: V2.coverImage,
      after: V3.coverImage,
    });
    expect(diff.images.gallery).toEqual({
      added: [],
      removed: [],
      reordered: false,
      altTexts: [],
    });
    expect(diff.sustainability).toEqual([]);
    expect(diff.organization).toEqual([]);
    expect(diff.general.fields).toEqual([]);
  });

  it('puts changed sections first, and the issuer only when it changed', () => {
    expect(orderedSections(diff)).toEqual([
      { key: 'general', changed: true },
      { key: 'materials', changed: true },
      { key: 'certifications', changed: true },
      { key: 'documents', changed: true },
      { key: 'images', changed: true },
      { key: 'sustainability', changed: false },
    ]);
    const rebranded = diffPassports(
      V2,
      {
        ...V2,
        organization: { ...V2.organization, brandColor: '#D12D23' },
      },
      'en',
    );
    expect(rebranded.organization).toEqual([
      { label: 'Brand colour', before: '#2F3281', after: '#D12D23' },
    ]);
    expect(orderedSections(rebranded)[0]).toEqual({
      key: 'organization',
      changed: true,
    });
  });

  it('compares figures, fields and a reordered gallery', () => {
    const next = diffPassports(
      V2,
      {
        ...V2,
        product: { ...V2.product, productionDate: null, sku: 'NVK-JKT-2042' },
        sustainability: { ...FIGURES, carbonFootprintKgCo2e: 13.8 },
        gallery: [...V2.gallery].reverse(),
      },
      'en',
    );
    expect(next.general.fields).toEqual([
      { label: 'SKU', before: 'NVK-JKT-2041', after: 'NVK-JKT-2042' },
      { label: 'Production date', before: '14 Sep 2026', after: null },
    ]);
    expect(next.sustainability).toEqual([
      {
        label: 'Carbon footprint',
        before: '14.2 kg CO₂e',
        after: '13.8 kg CO₂e',
      },
    ]);
    expect(next.images.gallery.reordered).toBe(true);
    expect(next.general.description).toBeNull();
  });

  it('notices a gallery image’s new description, matched by its file', () => {
    const described = diffPassports(
      V2,
      {
        ...V2,
        gallery: [
          { url: '/files/g2', altText: 'Hood up' },
          { url: '/files/g1', altText: null },
        ],
      },
      'en',
    );
    expect(described.images.gallery.altTexts).toEqual([
      { url: '/files/g2', position: 1, before: null, after: 'Hood up' },
    ]);
    expect(orderedSections(described)[0]).toEqual({
      key: 'images',
      changed: true,
    });
  });

  it('notices a material or certification renamed only in case', () => {
    const renamed = diffPassports(
      V2,
      {
        ...V2,
        materials: [
          { ...POLYAMIDE, name: 'Recycled Polyamide (face fabric)' },
          ...V2.materials.slice(1),
        ],
        certifications: [{ ...V2.certifications[0]!, name: 'Bluesign' }],
      },
      'en',
    );
    expect(renamed.materials.items).toEqual([
      {
        kind: 'changed',
        name: 'Recycled Polyamide (face fabric)',
        changes: [
          {
            label: 'Name',
            before: 'Recycled polyamide (face fabric)',
            after: 'Recycled Polyamide (face fabric)',
          },
        ],
      },
    ]);
    expect(renamed.certifications).toEqual([
      {
        kind: 'changed',
        name: 'Bluesign',
        changes: [{ label: 'Name', before: 'bluesign', after: 'Bluesign' }],
      },
    ]);
  });
});

describe('fileType', () => {
  it('names a file by its subtype', () => {
    expect(fileType('application/pdf')).toBe('PDF');
    expect(fileType('image/svg+xml')).toBe('SVG');
  });
});

describe('diffPassports in Italian', () => {
  it('words labels and values in Italian, names and data as typed', () => {
    const diff = diffPassports(V2, V3, 'it');
    expect(diff.certifications).toEqual([
      {
        kind: 'added',
        name: 'Global Recycled Standard (GRS)',
        detail: 'Textile Exchange · scadenza 9 giu 2027',
      },
    ]);
    // The document kind is the interface's word; its title is the brand's.
    expect(diff.documents).toEqual([
      { kind: 'added', name: 'Scheda tecnica', detail: 'PDF · 640 KB' },
    ]);
  });

  it('formats figures, dates and countries the Italian way', () => {
    const next = diffPassports(
      V2,
      {
        ...V2,
        product: {
          ...V2.product,
          productionDate: null,
          originCountry: { code: 'IT', name: 'Italy' },
        },
        sustainability: { ...FIGURES, carbonFootprintKgCo2e: 13.8 },
      },
      'it',
    );
    expect(next.general.fields).toEqual([
      { label: 'Data di produzione', before: '14 set 2026', after: null },
      { label: 'Paese di origine', before: 'Portogallo', after: 'Italia' },
    ]);
    expect(next.sustainability).toEqual([
      {
        label: 'Impronta di carbonio',
        before: '14,2 kg CO₂e',
        after: '13,8 kg CO₂e',
      },
    ]);
  });
});
