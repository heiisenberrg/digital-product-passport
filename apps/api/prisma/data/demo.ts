/**
 * The demo: what the seed adds so the dashboard, the passports and the
 * analytics have something to show. Fictional, like the organization. Times
 * are counted back from when the seed runs; certificate dates are fixed.
 */

export type DocumentKind = 'USER_MANUAL' | 'WARRANTY' | 'TECHNICAL_DATASHEET';

/** Where an item first appears: in the product's 1st, 2nd or 3rd publish. */
export type Stage = 1 | 2 | 3;

export interface DemoCertification {
  name: string;
  issuingAuthority: string;
  /** YYYY-MM-DD. */
  issueDate: string;
  /** YYYY-MM-DD, or null when it doesn't expire. */
  expiryDate: string | null;
  stage: Stage;
}

export interface DemoDocument {
  kind: DocumentKind;
  title: string;
  stage: Stage;
}

export interface DemoImage {
  /** The generated placeholder's colour. */
  color: string;
  altText: string;
  stage: Stage;
}

export interface DemoProduct {
  /** A sample product (data/products.ts), by SKU and serial number. */
  sku: string;
  serialNumber: string;
  createdDaysAgo: number;
  /** Each publish, oldest first, in days ago; empty: it stays a draft. */
  publishedDaysAgo: number[];
  cover: DemoImage | null;
  gallery: DemoImage[];
  certifications: DemoCertification[];
  documents: DemoDocument[];
  /** Its share of the demo scans, relative to the others'. */
  scanWeight: number;
}

/** A draft the demo only backdates. */
function draft(
  sku: string,
  serialNumber: string,
  createdDaysAgo: number,
): DemoProduct {
  return {
    sku,
    serialNumber,
    createdDaysAgo,
    publishedDaysAgo: [],
    cover: null,
    gallery: [],
    certifications: [],
    documents: [],
    scanWeight: 0,
  };
}

/**
 * Twelve products, eight published: the jacket three times (its
 * certifications came with the second publish, its documents and gallery with
 * the third). Its OEKO-TEX certificate has expired, and three drafts lack
 * sustainability figures: the dashboard's "Needs attention".
 */
export const DEMO_PRODUCTS: readonly DemoProduct[] = [
  {
    sku: 'NVK-JKT-2041',
    serialNumber: 'NV2041-00087',
    createdDaysAgo: 72,
    publishedDaysAgo: [58, 21, 4],
    cover: {
      color: '#C8442F',
      altText: 'Arctic Trail Shell Jacket in signal red, front view',
      stage: 1,
    },
    gallery: [
      { color: '#9E3323', altText: 'The jacket from the back', stage: 3 },
      { color: '#E07A5F', altText: 'The helmet-compatible hood', stage: 3 },
    ],
    certifications: [
      {
        name: 'OEKO-TEX Standard 100',
        issuingAuthority: 'OEKO-TEX Association',
        issueDate: '2025-11-18',
        expiryDate: '2026-11-17',
        stage: 2,
      },
      {
        name: 'bluesign® product',
        issuingAuthority: 'bluesign technologies',
        issueDate: '2026-03-02',
        expiryDate: '2027-03-01',
        stage: 2,
      },
    ],
    documents: [
      { kind: 'USER_MANUAL', title: 'Care & repair guide', stage: 3 },
      { kind: 'WARRANTY', title: 'Lifetime warranty', stage: 3 },
      { kind: 'TECHNICAL_DATASHEET', title: 'Technical datasheet', stage: 3 },
    ],
    scanWeight: 30,
  },
  {
    sku: 'NVK-BPK-0408',
    serialNumber: 'NV0408-00213',
    createdDaysAgo: 64,
    publishedDaysAgo: [51],
    cover: {
      color: '#3D5A80',
      altText: 'Fjell 40L Hiking Backpack in fjord blue',
      stage: 1,
    },
    gallery: [
      { color: '#293F5C', altText: 'The adjustable back system', stage: 1 },
    ],
    certifications: [
      {
        name: 'Global Recycled Standard (GRS)',
        issuingAuthority: 'Textile Exchange',
        issueDate: '2026-06-10',
        expiryDate: '2027-06-09',
        stage: 1,
      },
    ],
    documents: [
      { kind: 'USER_MANUAL', title: 'Fitting guide', stage: 1 },
      { kind: 'WARRANTY', title: 'Warranty', stage: 1 },
    ],
    scanWeight: 20,
  },
  {
    sku: 'NVK-HRN-0220',
    serialNumber: 'NV0220-00041',
    createdDaysAgo: 50,
    publishedDaysAgo: [44],
    cover: {
      color: '#E9A23B',
      altText: 'Kjerag Climbing Harness in amber',
      stage: 1,
    },
    gallery: [],
    certifications: [
      {
        name: 'EN 12277 Type C',
        issuingAuthority: 'TÜV SÜD',
        issueDate: '2026-01-20',
        expiryDate: null,
        stage: 1,
      },
    ],
    documents: [
      { kind: 'USER_MANUAL', title: 'Instructions for use', stage: 1 },
    ],
    scanWeight: 5,
  },
  {
    sku: 'NVK-BOT-0912',
    serialNumber: 'NV0912-00104',
    createdDaysAgo: 47,
    publishedDaysAgo: [39],
    cover: {
      color: '#7A5230',
      altText: 'Sarek Trekking Boot in brown full-grain leather',
      stage: 1,
    },
    gallery: [],
    certifications: [
      {
        name: 'Leather Working Group (LWG) Gold',
        issuingAuthority: 'Leather Working Group',
        issueDate: '2026-02-15',
        expiryDate: '2027-02-14',
        stage: 1,
      },
    ],
    documents: [
      { kind: 'USER_MANUAL', title: 'Care & resoling guide', stage: 1 },
      { kind: 'WARRANTY', title: 'Warranty', stage: 1 },
    ],
    scanWeight: 14,
  },
  {
    sku: 'NVK-BSL-1120',
    serialNumber: 'NV1120-00064',
    createdDaysAgo: 40,
    publishedDaysAgo: [33],
    cover: {
      color: '#5B6770',
      altText: 'Tind Merino Base Layer in slate grey',
      stage: 1,
    },
    gallery: [],
    certifications: [
      {
        name: 'Responsible Wool Standard (RWS)',
        issuingAuthority: 'Textile Exchange',
        issueDate: '2026-04-01',
        expiryDate: '2027-03-31',
        stage: 1,
      },
    ],
    documents: [],
    scanWeight: 11,
  },
  {
    sku: 'NVK-BNE-0115',
    serialNumber: 'NV0115-00208',
    createdDaysAgo: 31,
    publishedDaysAgo: [26],
    cover: {
      color: '#B8A88A',
      altText: 'Hardanger Wool Beanie in undyed oatmeal wool',
      stage: 1,
    },
    gallery: [],
    certifications: [
      {
        name: 'Responsible Wool Standard (RWS)',
        issuingAuthority: 'Textile Exchange',
        issueDate: '2026-04-01',
        expiryDate: '2027-03-31',
        stage: 1,
      },
    ],
    documents: [],
    scanWeight: 4,
  },
  {
    sku: 'NVK-TNT-0202',
    serialNumber: 'NV0202-00027',
    createdDaysAgo: 27,
    publishedDaysAgo: [22],
    cover: {
      color: '#4F7A5A',
      altText: 'Jotun 2-Person Tent in forest green, pitched',
      stage: 1,
    },
    gallery: [],
    certifications: [
      {
        name: 'bluesign® product',
        issuingAuthority: 'bluesign technologies',
        issueDate: '2026-05-12',
        expiryDate: '2027-05-11',
        stage: 1,
      },
    ],
    documents: [
      { kind: 'USER_MANUAL', title: 'Pitching instructions', stage: 1 },
      { kind: 'TECHNICAL_DATASHEET', title: 'Technical datasheet', stage: 1 },
    ],
    scanWeight: 9,
  },
  {
    sku: 'NVK-TRS-0611',
    serialNumber: 'NV0611-00152',
    createdDaysAgo: 22,
    publishedDaysAgo: [17],
    cover: {
      color: '#2A9D8F',
      altText: 'Senja Trail Running Shoe in glacier teal',
      stage: 1,
    },
    gallery: [],
    certifications: [],
    documents: [{ kind: 'WARRANTY', title: 'Warranty', stage: 1 }],
    scanWeight: 7,
  },
  // Missing details and figures: "Needed to publish" and "Needs attention".
  draft('NVK-PRK-3300', 'NV3300-00012', 12),
  draft('NVK-PNT-1505', 'NV1505-00031', 9),
  draft('NVK-BTL-0750', 'NV0750-00019', 6),
  // Complete but for its cover image.
  draft('NVK-PLS-0930', 'NV0930-00076', 2),
];

/** Scans per day, oldest first, about 600 in all; the last is today, cut at the hour the seed runs. */
export const SCANS_PER_DAY: readonly number[] = [
  28, 31, 36, 33, 39, 47, 52, 37, 40, 45, 42, 48, 61, 64,
];

/** The share of scans from a QR code; the rest are direct visits. */
export const QR_SHARE = 0.72;

/** Where the scans come from (relative weights) and the languages browsers there prefer. */
export const SCAN_COUNTRIES: readonly {
  /** Null: no public address, or one the locator can't place. */
  code: string | null;
  weight: number;
  languages: string[];
}[] = [
  { code: 'IT', weight: 22, languages: ['it-IT'] },
  { code: 'NO', weight: 16, languages: ['nb-NO', 'nn-NO'] },
  { code: 'DE', weight: 14, languages: ['de-DE'] },
  { code: 'SE', weight: 9, languages: ['sv-SE'] },
  { code: 'AT', weight: 7, languages: ['de-AT'] },
  { code: 'CH', weight: 6, languages: ['de-CH', 'fr-CH'] },
  { code: 'FR', weight: 6, languages: ['fr-FR'] },
  { code: 'GB', weight: 5, languages: ['en-GB'] },
  { code: 'DK', weight: 4, languages: ['da-DK'] },
  { code: 'NL', weight: 4, languages: ['nl-NL'] },
  { code: 'FI', weight: 3, languages: ['fi-FI'] },
  { code: 'US', weight: 3, languages: ['en-US'] },
  { code: 'ES', weight: 2, languages: ['es-ES'] },
  { code: 'PL', weight: 2, languages: ['pl-PL'] },
  { code: null, weight: 3, languages: ['en-US'] },
];

/** The share of browsers that prefer English, wherever they are. */
export const ENGLISH_SHARE = 0.12;

/**
 * The browsers scanning, as user agents (the seed reads them the way the app
 * does), weighted among QR scans (phones, mostly) and among direct visits.
 */
export const SCAN_DEVICES: readonly {
  userAgent: string;
  qrWeight: number;
  directWeight: number;
}[] = [
  {
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 ' +
      '(KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
    qrWeight: 44,
    directWeight: 14,
  },
  {
    userAgent:
      'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 ' +
      '(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    qrWeight: 34,
    directWeight: 10,
  },
  {
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 ' +
      '(KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36',
    qrWeight: 12,
    directWeight: 3,
  },
  {
    userAgent:
      'Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 ' +
      '(KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    qrWeight: 4,
    directWeight: 4,
  },
  {
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
      '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    qrWeight: 2,
    directWeight: 30,
  },
  {
    userAgent:
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 ' +
      '(KHTML, like Gecko) Version/18.2 Safari/605.1.15',
    qrWeight: 2,
    directWeight: 18,
  },
  {
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
    qrWeight: 1,
    directWeight: 11,
  },
  {
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
      '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
    qrWeight: 1,
    directWeight: 10,
  },
];
