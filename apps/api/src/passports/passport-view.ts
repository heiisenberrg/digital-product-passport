import { certificationStatus } from '../products/certifications/certification-rules.js';
import type { PassportSnapshot, SnapshotFile } from './passport-snapshot.js';
import type { PublicPassport } from './passports.schemas.js';

/** What a passport page needs besides the snapshot. */
export interface PassportViewContext {
  /** The saved draft (the editor's Preview tab) rather than a published version. */
  preview: boolean;
  passport: PublicPassport['passport'];
  /** Where the page's reader gets a file: /files/{id} signed in, a public path otherwise. */
  fileUrl: (fileId: string) => string;
  /** "YYYY-MM-DD" where the organization is: certifications expire by its calendar. */
  today: string;
}

/** A snapshot as a passport page shows it. Pure. */
export function toPassportView(
  snapshot: PassportSnapshot,
  context: PassportViewContext,
): PublicPassport {
  const { fileUrl } = context;
  const file = (stored: SnapshotFile) => ({
    url: fileUrl(stored.id),
    name: stored.name,
    contentType: stored.contentType,
    sizeBytes: stored.sizeBytes,
  });
  const image = (stored: { file: SnapshotFile; altText: string | null }) => ({
    url: fileUrl(stored.file.id),
    altText: stored.altText,
  });
  const { sustainability } = snapshot;
  const anyFigure = Object.values(sustainability).some(
    (value) => value !== null,
  );

  return {
    preview: context.preview,
    organization: toPassportOrganization(snapshot.organization, fileUrl),
    product: { ...snapshot.product },
    coverImage: snapshot.coverImage ? image(snapshot.coverImage) : null,
    gallery: snapshot.gallery.map(image),
    materials: snapshot.materials.map((material) => ({ ...material })),
    sustainability: anyFigure ? { ...sustainability } : null,
    certifications: snapshot.certifications.map((certification) => ({
      name: certification.name,
      issuingAuthority: certification.issuingAuthority,
      issueDate: certification.issueDate,
      expiryDate: certification.expiryDate,
      status: certificationStatus(certification.expiryDate, context.today),
      file: file(certification.file),
    })),
    documents: snapshot.documents.map((document) => ({
      kind: document.kind,
      title: document.title,
      file: file(document.file),
    })),
    passport: context.passport,
  };
}

/** The issuer as the passport shows it: its frozen name, site, colour and logo. */
export function toPassportOrganization(
  organization: PassportSnapshot['organization'],
  fileUrl: (fileId: string) => string,
): PublicPassport['organization'] {
  return {
    name: organization.name,
    website: organization.website,
    brandColor: organization.brandColor,
    // The logo is the organization's name, as an image.
    logo: organization.logo
      ? { url: fileUrl(organization.logo.id), altText: organization.name }
      : null,
  };
}
