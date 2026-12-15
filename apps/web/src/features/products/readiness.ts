import type { PublishReadiness } from './api';
import type { EditorSection } from './sections';

/** One line of the rail's "Ready to publish" list. */
export interface RequiredRow {
  label: string;
  section: EditorSection;
  ok: boolean;
  /** "0 of 5", "92%", "Missing", or empty. */
  note: string;
}

export interface OptionalRow {
  label: string;
  section: EditorSection;
  /** An expired certification: published anyway, but worth a look. */
  warn: boolean;
  note: string;
}

/** 92 → "92%", 99.5 → "99.5%". */
export function formatPercent(value: number): string {
  return `${Number(value.toFixed(2))}%`;
}

/** "3 things needed to publish", "1 thing needed to publish". */
export function thingsNeeded(count: number): string {
  return `${count} ${count === 1 ? 'thing' : 'things'} needed to publish`;
}

/** The required checks, in the rail's order. */
export function requiredRows(readiness: PublishReadiness): RequiredRow[] {
  const { details, coverImage, sustainability, materials } = readiness;
  return [
    // Required to save a product at all, so always there.
    {
      label: 'Name, SKU, serial number, category',
      section: 'general',
      ok: true,
      note: '',
    },
    {
      label: 'Description, production date, country of origin',
      section: 'general',
      ok: details.ok,
      note: details.ok ? '' : 'Missing',
    },
    {
      label: 'Cover image',
      section: 'images',
      ok: coverImage.ok,
      note: coverImage.ok ? '' : 'Missing',
    },
    {
      label: 'Sustainability · all 5 fields',
      section: 'sustainability',
      ok: sustainability.ok,
      note: sustainability.ok ? '' : `${sustainability.filled} of 5`,
    },
    {
      label: 'Materials total 100%',
      section: 'materials',
      ok: materials.ok,
      note:
        materials.count === 0
          ? 'None added · optional'
          : formatPercent(materials.totalPercent),
    },
  ];
}

/** Certifications, documents and gallery: counted, never required. */
export function optionalRows(readiness: PublishReadiness): OptionalRow[] {
  const { certifications, documents, galleryImages } = readiness;
  return [
    {
      label:
        certifications.count > 0
          ? `Certifications · ${certifications.count}`
          : 'Certifications',
      section: 'certifications',
      warn: certifications.expired > 0,
      note:
        certifications.count === 0
          ? 'None'
          : certifications.expired > 0
            ? `${certifications.expired} expired`
            : certifications.count === 1
              ? 'Valid'
              : 'All valid',
    },
    {
      label:
        documents.count > 0
          ? `Documents · ${documents.count} of 3`
          : 'Documents',
      section: 'documents',
      warn: false,
      note: documents.count > 0 ? '' : 'None',
    },
    {
      label: 'Gallery images',
      section: 'images',
      warn: false,
      note: galleryImages.count > 0 ? String(galleryImages.count) : 'None',
    },
  ];
}

const DETAIL_NAMES = {
  description: 'Description',
  productionDate: 'Production date',
  originCountry: 'Country of origin',
} as const;

/** What the blocked publish dialog lists: only what's missing, each with its tab. */
export function blockedItems(
  readiness: PublishReadiness,
): { label: string; section: EditorSection }[] {
  const items: { label: string; section: EditorSection }[] = [];
  const { details, coverImage, sustainability, materials } = readiness;
  if (!details.ok) {
    const names = details.missing.map((key, i) =>
      i === 0 ? DETAIL_NAMES[key] : DETAIL_NAMES[key].toLowerCase(),
    );
    items.push({ label: joinAnd(names), section: 'general' });
  }
  if (!coverImage.ok) items.push({ label: 'Cover image', section: 'images' });
  if (!sustainability.ok) {
    items.push({
      label: `Sustainability · all 5 fields (now ${sustainability.filled} of 5)`,
      section: 'sustainability',
    });
  }
  if (!materials.ok) {
    items.push({
      label: `Materials total 100% (now ${formatPercent(materials.totalPercent)})`,
      section: 'materials',
    });
  }
  return items;
}

/** ["A", "b", "c"] → "A, b and c". */
function joinAnd(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}
