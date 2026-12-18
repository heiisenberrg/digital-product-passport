import type { PublicPassport } from '@/features/passports/components/PassportView';

const FILE = {
  url: '/passport/p/files/f',
  name: 'file.pdf',
  contentType: 'application/pdf',
  sizeBytes: 1000,
};

/**
 * A published passport as `GET /passport/{id}` returns it, made up for tests:
 * every section filled in, verified, one certification and one document.
 */
export const PASSPORT: PublicPassport = {
  preview: false,
  organization: {
    name: 'Test Outdoor',
    website: null,
    brandColor: null,
    logo: { url: '/passport/p/files/logo', altText: null },
  },
  product: {
    name: 'Test Shell Jacket',
    sku: 'TST-0001',
    serialNumber: 'TS0001-00001',
    description: 'A waterproof shell, 62% recycled, with taped seams.',
    category: 'Apparel',
    productionDate: '2026-09-14',
    originCountry: { code: 'PT', name: 'Portugal' },
  },
  coverImage: { url: '/passport/p/files/cover', altText: null },
  gallery: [],
  materials: [
    {
      name: 'Recycled polyamide',
      percentage: 62,
      originCountry: { code: 'TW', name: 'Taiwan' },
      isRecyclable: true,
    },
    {
      name: 'Elastane',
      percentage: 38,
      originCountry: null,
      isRecyclable: false,
    },
  ],
  sustainability: {
    carbonFootprintKgCo2e: 14.2,
    waterConsumptionLiters: 86,
    recycledContentPct: 76,
    repairabilityScore: 8.4,
    isRecyclable: true,
  },
  certifications: [
    {
      name: 'Global Recycled Standard',
      issuingAuthority: 'Textile Exchange',
      issueDate: '2026-06-10',
      expiryDate: null,
      status: 'valid',
      file: FILE,
    },
  ],
  documents: [{ kind: 'warranty', title: 'Warranty · 5 years', file: FILE }],
  passport: {
    publicId: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
    url: 'https://dpp.example.com/passport/7c9e6679-7425-40de-944b-e07fc1f90ae7',
    status: 'ACTIVE',
    version: 3,
    firstPublishedAt: '2026-10-02T08:00:00.000Z',
    publishedAt: '2026-12-13T08:46:00.000Z',
    withdrawnAt: null,
    createdOn: '2026-10-02',
    qrCode: '/passport/7c9e6679-7425-40de-944b-e07fc1f90ae7/qr',
    verification: { verified: true, contentHash: 'a'.repeat(64) },
  },
};
