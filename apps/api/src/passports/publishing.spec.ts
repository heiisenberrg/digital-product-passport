import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { canonicalJson, contentHash } from './content-hash.js';
import {
  buildProductContent,
  buildSnapshot as build,
  type DraftRow,
  type IssuerRow,
  productContentOf,
  readSnapshot,
  snapshotFiles,
} from './passport-snapshot.js';
import { toPassportView } from './passport-view.js';
import {
  notReadyError,
  publishReadiness,
  readinessIssues,
} from './publish-readiness.js';

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const decimal = (value: string) => new Prisma.Decimal(value);
const file = (id: string, name = `${id}.pdf`) => ({
  id,
  originalName: name,
  mimeType: 'application/pdf',
  sizeBytes: 1000,
  sha256: 'a'.repeat(64),
});

const ISSUER: IssuerRow = {
  name: 'Nordvik',
  website: 'https://nordvik.example',
  brandColor: '#2F3281',
  logoFile: file('logo', 'logo.png'),
};
const buildSnapshot = (row: DraftRow, issuer: IssuerRow = ISSUER) =>
  build(row, issuer);

/** A product with everything publishing needs. */
function readyRow(): DraftRow {
  return {
    name: 'Trail Jacket',
    sku: 'TST-1',
    serialNumber: 'S-1',
    description: 'A jacket.',
    productionDate: day('2026-09-14'),
    category: { name: 'Apparel' },
    originCountry: { code: 'PT', name: 'Portugal' },
    images: [
      { kind: 'GALLERY', altText: null, file: file('g1', 'g1.jpg') },
      { kind: 'COVER', altText: 'Front', file: file('c1', 'c1.jpg') },
    ],
    materials: [
      {
        name: 'Polyamide',
        percentage: decimal('66.67'),
        isRecyclable: true,
        originCountry: null,
      },
      {
        name: 'Elastane',
        percentage: decimal('33.33'),
        isRecyclable: false,
        originCountry: { code: 'IT', name: 'Italy' },
      },
    ],
    sustainability: {
      carbonFootprintKgCo2e: decimal('14.2'),
      waterConsumptionLiters: decimal('86'),
      recycledContentPct: decimal('76'),
      repairabilityScore: decimal('8.4'),
      isRecyclable: false,
    },
    certifications: [
      {
        name: 'GRS',
        issuingAuthority: 'Textile Exchange',
        issueDate: day('2025-01-01'),
        expiryDate: day('2026-12-12'),
        file: file('cert'),
      },
    ],
    documents: [
      { kind: 'WARRANTY', title: 'Warranty', file: file('w') },
      { kind: 'USER_MANUAL', title: 'Manual', file: file('m') },
    ],
  } as unknown as DraftRow;
}

describe('buildSnapshot', () => {
  it('freezes the product with plain numbers, ISO days and the passport’s order', () => {
    const snapshot = buildSnapshot(readyRow());

    expect(snapshot.schemaVersion).toBe(1);
    expect(snapshot.organization).toEqual({
      name: 'Nordvik',
      website: 'https://nordvik.example',
      brandColor: '#2F3281',
      logo: expect.objectContaining({ id: 'logo', sha256: 'a'.repeat(64) }),
    });
    expect(snapshot.product).toMatchObject({
      category: 'Apparel',
      productionDate: '2026-09-14',
      originCountry: { code: 'PT', name: 'Portugal' },
    });
    expect(snapshot.coverImage).toEqual({
      altText: 'Front',
      file: expect.objectContaining({ id: 'c1', name: 'c1.jpg' }),
    });
    expect(snapshot.gallery.map((image) => image.file.id)).toEqual(['g1']);
    expect(snapshot.materials.map((m) => m.percentage)).toEqual([66.67, 33.33]);
    expect(snapshot.sustainability).toEqual({
      carbonFootprintKgCo2e: 14.2,
      waterConsumptionLiters: 86,
      recycledContentPct: 76,
      repairabilityScore: 8.4,
      isRecyclable: false,
    });
    expect(snapshot.certifications[0]).toMatchObject({
      issueDate: '2025-01-01',
      expiryDate: '2026-12-12',
    });
    expect(snapshot.documents.map((d) => d.kind)).toEqual([
      'user_manual',
      'warranty',
    ]);
  });

  it('gives null figures when the product has no sustainability row', () => {
    const row = { ...readyRow(), sustainability: null };
    expect(Object.values(buildSnapshot(row).sustainability)).toEqual([
      null,
      null,
      null,
      null,
      null,
    ]);
  });
});

describe('product content', () => {
  it('is the snapshot without its issuer, built or read back', () => {
    const row = readyRow();
    const snapshot = buildSnapshot(row);
    const content = buildProductContent(row);

    expect(snapshot).toEqual({
      schemaVersion: 1,
      organization: snapshot.organization,
      ...content,
    });
    expect(Object.keys(content).sort()).toEqual([
      'certifications',
      'coverImage',
      'documents',
      'gallery',
      'materials',
      'product',
      'sustainability',
    ]);
    // A new logo changes the snapshot, not what the product itself holds.
    const rebranded = {
      ...snapshot,
      organization: { ...snapshot.organization, logo: null },
    };
    expect(canonicalJson(productContentOf(rebranded))).toBe(
      canonicalJson(content),
    );
  });
});

describe('contentHash', () => {
  it('ignores key order, as jsonb stores it', () => {
    expect(canonicalJson({ b: 1, a: [{ d: null, c: 'x' }] })).toBe(
      '{"a":[{"c":"x","d":null}],"b":1}',
    );
    expect(contentHash({ a: 1, b: 2 })).toBe(contentHash({ b: 2, a: 1 }));
  });

  it('changes with any value, and is 64 hex characters', () => {
    const snapshot = buildSnapshot(readyRow());
    const edited = buildSnapshot({ ...readyRow(), name: 'Trail Jacket 2' });
    expect(contentHash(snapshot)).toMatch(/^[0-9a-f]{64}$/);
    expect(contentHash(snapshot)).not.toBe(contentHash(edited));
    expect(contentHash(JSON.parse(JSON.stringify(snapshot)))).toBe(
      contentHash(snapshot),
    );
  });

  it('refuses numbers JSON can’t carry', () => {
    expect(() => canonicalJson({ a: Number.NaN })).toThrow(TypeError);
  });
});

describe('publishReadiness', () => {
  const today = '2026-12-13';

  it('is ready when everything required is there, counting the optional parts', () => {
    const readiness = publishReadiness(buildSnapshot(readyRow()), today);
    expect(readiness).toMatchObject({
      ready: true,
      missing: 0,
      materials: { ok: true, count: 2, totalPercent: 100 },
      certifications: { count: 1, expired: 1 },
      documents: { count: 2 },
      galleryImages: { count: 1 },
    });
    expect(readinessIssues(readiness)).toEqual([]);
  });

  it('accepts no materials at all: they are optional', () => {
    const row = { ...readyRow(), materials: [] };
    expect(publishReadiness(buildSnapshot(row), today).ready).toBe(true);
  });

  it('counts each failing check once and names every field at fault', () => {
    const row = {
      ...readyRow(),
      description: null,
      originCountry: null,
      images: [],
      materials: [
        {
          name: 'Polyamide',
          percentage: decimal('92'),
          isRecyclable: true,
          originCountry: null,
        },
      ],
      sustainability: null,
    } as unknown as DraftRow;
    const readiness = publishReadiness(buildSnapshot(row), today);

    expect(readiness).toMatchObject({
      ready: false,
      missing: 4,
      details: { ok: false, missing: ['description', 'originCountry'] },
      coverImage: { ok: false },
      sustainability: { ok: false, filled: 0 },
      materials: { ok: false, totalPercent: 92 },
    });
    expect(readinessIssues(readiness).map((issue) => issue.path)).toEqual([
      'description',
      'originCountryCode',
      'coverImage',
      'sustainability',
      'materials',
    ]);
    const error = notReadyError(readiness);
    expect(error.message).toBe('4 things needed to publish.');
    expect(error.issues.at(-1)?.message).toBe(
      'Bring the materials to a total of 100% (now 92%).',
    );
  });

  it('says "1 thing" for one', () => {
    const row = { ...readyRow(), images: [] } as unknown as DraftRow;
    const readiness = publishReadiness(buildSnapshot(row), today);
    expect(notReadyError(readiness).message).toBe('1 thing needed to publish.');
  });
});

describe('toPassportView', () => {
  it('links files through the reader’s path and dates certifications by the organization’s day', () => {
    const view = toPassportView(buildSnapshot(readyRow()), {
      preview: true,
      passport: null,
      fileUrl: (id) => `/x/${id}`,
      today: '2026-12-12',
    });

    expect(view.organization.logo).toEqual({
      url: '/x/logo',
      altText: 'Nordvik',
    });
    expect(view.coverImage).toEqual({ url: '/x/c1', altText: 'Front' });
    expect(view.certifications[0]).toMatchObject({
      status: 'valid',
      file: { url: '/x/cert', name: 'cert.pdf' },
    });
    expect(view.documents[0]?.file.url).toBe('/x/m');
    expect(view.passport).toBeNull();
  });

  it('has no sustainability block when no figure is filled in', () => {
    const row = { ...readyRow(), sustainability: null };
    const view = toPassportView(
      buildSnapshot(row, { ...ISSUER, logoFile: null }),
      {
        preview: true,
        passport: null,
        fileUrl: (id) => id,
        today: '2026-12-13',
      },
    );
    expect(view.sustainability).toBeNull();
    expect(view.organization.logo).toBeNull();
    expect(view.certifications[0]?.status).toBe('expired');
  });
});

describe('snapshotFiles', () => {
  it('lists every file the page shows: logo, cover, gallery, certificates, documents', () => {
    const files = snapshotFiles(buildSnapshot(readyRow()));
    expect([...files.keys()].sort()).toEqual(
      ['c1', 'cert', 'g1', 'logo', 'm', 'w'].sort(),
    );
    expect(files.get('c1')?.sha256).toBe('a'.repeat(64));
  });

  it('leaves out what isn’t there', () => {
    const row = {
      ...readyRow(),
      images: [],
      certifications: [],
      documents: [],
    };
    const files = snapshotFiles(
      buildSnapshot(row, { ...ISSUER, logoFile: null }),
    );
    expect(files.size).toBe(0);
  });
});

describe('readSnapshot', () => {
  it('reads back a stored snapshot', () => {
    const snapshot = buildSnapshot(readyRow());
    const stored = JSON.parse(JSON.stringify(snapshot)) as Prisma.JsonValue;
    expect(readSnapshot(stored)).toEqual(snapshot);
  });

  it('refuses a shape it doesn’t know', () => {
    expect(() => readSnapshot({ schemaVersion: 2 })).toThrow(
      'Unknown passport snapshot version.',
    );
    expect(() => readSnapshot([])).toThrow();
    expect(() => readSnapshot(null)).toThrow();
  });
});
