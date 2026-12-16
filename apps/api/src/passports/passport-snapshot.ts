import { isoDay } from '../common/dates.js';
import type { Prisma } from '../generated/prisma/client.js';
import {
  DOCUMENT_KINDS,
  type DocumentKind,
} from '../products/documents/documents.schemas.js';

/**
 * A passport version's frozen content: the product, and the organization that
 * issued it, as they were when it was published. Stored as JSON
 * (passport_versions.snapshot) and hashed, so the public page can show exactly
 * what was published and check it wasn't changed. A new logo or brand colour
 * reaches a passport when it is published again, like any other edit.
 *
 * Bump schemaVersion when the shape changes; readers must keep reading old ones.
 */
export interface PassportSnapshot {
  schemaVersion: 1;
  organization: {
    name: string;
    website: string | null;
    brandColor: string | null;
    logo: SnapshotFile | null;
  };
  product: {
    name: string;
    sku: string;
    serialNumber: string;
    description: string | null;
    category: string;
    productionDate: string | null;
    originCountry: SnapshotCountry | null;
  };
  coverImage: SnapshotImage | null;
  gallery: SnapshotImage[];
  materials: SnapshotMaterial[];
  sustainability: SnapshotSustainability;
  certifications: SnapshotCertification[];
  documents: SnapshotDocument[];
}

export interface SnapshotCountry {
  code: string;
  name: string;
}

/** A stored file. Its SHA-256 puts the bytes themselves under the content hash. */
export interface SnapshotFile {
  id: string;
  name: string;
  contentType: string;
  sizeBytes: number;
  sha256: string;
}

export interface SnapshotImage {
  file: SnapshotFile;
  altText: string | null;
}

export interface SnapshotMaterial {
  name: string;
  percentage: number;
  originCountry: SnapshotCountry | null;
  isRecyclable: boolean;
}

export interface SnapshotSustainability {
  carbonFootprintKgCo2e: number | null;
  waterConsumptionLiters: number | null;
  recycledContentPct: number | null;
  repairabilityScore: number | null;
  isRecyclable: boolean | null;
}

export interface SnapshotCertification {
  name: string;
  issuingAuthority: string;
  issueDate: string;
  expiryDate: string | null;
  file: SnapshotFile;
}

export interface SnapshotDocument {
  kind: DocumentKind;
  title: string;
  file: SnapshotFile;
}

const FILE_FIELDS = {
  id: true,
  originalName: true,
  mimeType: true,
  sizeBytes: true,
  sha256: true,
} as const satisfies Prisma.FileSelect;

const COUNTRY_FIELDS = { code: true, name: true } as const;

/** Everything a snapshot is built from, in one read of the product. */
export const DRAFT_FIELDS = {
  name: true,
  sku: true,
  serialNumber: true,
  description: true,
  productionDate: true,
  category: { select: { name: true } },
  originCountry: { select: COUNTRY_FIELDS },
  images: {
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    select: {
      kind: true,
      altText: true,
      file: { select: FILE_FIELDS },
    },
  },
  materials: {
    orderBy: { sortOrder: 'asc' },
    select: {
      name: true,
      percentage: true,
      isRecyclable: true,
      originCountry: { select: COUNTRY_FIELDS },
    },
  },
  sustainability: {
    select: {
      carbonFootprintKgCo2e: true,
      waterConsumptionLiters: true,
      recycledContentPct: true,
      repairabilityScore: true,
      isRecyclable: true,
    },
  },
  certifications: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: {
      name: true,
      issuingAuthority: true,
      issueDate: true,
      expiryDate: true,
      file: { select: FILE_FIELDS },
    },
  },
  documents: {
    select: { kind: true, title: true, file: { select: FILE_FIELDS } },
  },
} as const satisfies Prisma.ProductSelect;

export type DraftRow = Prisma.ProductGetPayload<{
  select: typeof DRAFT_FIELDS;
}>;

/** The organization's public profile, as a snapshot freezes it. */
export const ISSUER_FIELDS = {
  name: true,
  website: true,
  brandColor: true,
  logoFile: { select: FILE_FIELDS },
} as const satisfies Prisma.OrganizationSelect;

export type IssuerRow = Prisma.OrganizationGetPayload<{
  select: typeof ISSUER_FIELDS;
}>;

/** A numeric column's value; Prisma reads them as Decimal. */
type Numeric = { toNumber(): number };

function toNumber(value: Numeric | null | undefined): number | null {
  return value == null ? null : value.toNumber();
}

function toFile(file: IssuerRow['logoFile'] & {}): SnapshotFile {
  return {
    id: file.id,
    name: file.originalName,
    contentType: file.mimeType,
    sizeBytes: file.sizeBytes,
    sha256: file.sha256,
  };
}

/** The product's and its organization's saved data, as a passport version freezes it. Pure. */
export function buildSnapshot(
  row: DraftRow,
  issuer: IssuerRow,
): PassportSnapshot {
  return {
    schemaVersion: 1,
    organization: {
      name: issuer.name,
      website: issuer.website,
      brandColor: issuer.brandColor,
      logo: issuer.logoFile ? toFile(issuer.logoFile) : null,
    },
    ...buildProductContent(row),
  };
}

/** A snapshot without its issuer: what the product itself contributes. */
export type ProductContent = Omit<
  PassportSnapshot,
  'schemaVersion' | 'organization'
>;

/** The product's saved data, as a snapshot holds it. Pure. */
export function buildProductContent(row: DraftRow): ProductContent {
  const cover = row.images.find((image) => image.kind === 'COVER');
  const figures = row.sustainability;

  return {
    product: {
      name: row.name,
      sku: row.sku,
      serialNumber: row.serialNumber,
      description: row.description,
      category: row.category.name,
      productionDate: isoDay(row.productionDate),
      originCountry: row.originCountry,
    },
    coverImage: cover
      ? { file: toFile(cover.file), altText: cover.altText }
      : null,
    gallery: row.images
      .filter((image) => image.kind === 'GALLERY')
      .map((image) => ({ file: toFile(image.file), altText: image.altText })),
    materials: row.materials.map((material) => ({
      name: material.name,
      percentage: material.percentage.toNumber(),
      originCountry: material.originCountry,
      isRecyclable: material.isRecyclable,
    })),
    sustainability: {
      carbonFootprintKgCo2e: toNumber(figures?.carbonFootprintKgCo2e),
      waterConsumptionLiters: toNumber(figures?.waterConsumptionLiters),
      recycledContentPct: toNumber(figures?.recycledContentPct),
      repairabilityScore: toNumber(figures?.repairabilityScore),
      isRecyclable: figures?.isRecyclable ?? null,
    },
    certifications: row.certifications.map((certification) => ({
      name: certification.name,
      issuingAuthority: certification.issuingAuthority,
      issueDate: isoDay(certification.issueDate),
      expiryDate: isoDay(certification.expiryDate),
      file: toFile(certification.file),
    })),
    // The passport's order: user manual, warranty, technical datasheet.
    documents: row.documents
      .map((document) => ({
        kind: document.kind.toLowerCase() as DocumentKind,
        title: document.title,
        file: toFile(document.file),
      }))
      .sort(
        (a, b) =>
          DOCUMENT_KINDS.indexOf(a.kind) - DOCUMENT_KINDS.indexOf(b.kind),
      ),
  };
}

/** A stored snapshot's product content: everything but its issuer. */
export function productContentOf(snapshot: PassportSnapshot): ProductContent {
  const {
    schemaVersion: _version,
    organization: _issuer,
    ...content
  } = snapshot;
  return content;
}

/** How many of the five sustainability figures are filled in. */
export function sustainabilityFilled(
  sustainability: SnapshotSustainability,
): number {
  return Object.values(sustainability).filter((value) => value !== null).length;
}

/** A stored snapshot read back. A shape this code doesn't know is a bug, not bad input. */
export function readSnapshot(json: Prisma.JsonValue): PassportSnapshot {
  if (
    typeof json !== 'object' ||
    json === null ||
    Array.isArray(json) ||
    json['schemaVersion'] !== 1
  ) {
    throw new Error('Unknown passport snapshot version.');
  }
  return json as unknown as PassportSnapshot;
}

/** Every file a snapshot shows, by id: all its public page may serve. */
export function snapshotFiles(
  snapshot: PassportSnapshot,
): Map<string, SnapshotFile> {
  const files = [
    snapshot.organization.logo,
    snapshot.coverImage?.file ?? null,
    ...snapshot.gallery.map((image) => image.file),
    ...snapshot.certifications.map((certification) => certification.file),
    ...snapshot.documents.map((document) => document.file),
  ].filter((file): file is SnapshotFile => file !== null);
  return new Map(files.map((file) => [file.id, file]));
}
