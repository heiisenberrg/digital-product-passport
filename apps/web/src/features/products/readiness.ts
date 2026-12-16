import { formatsFor } from '@/i18n/format';
import type { Locale } from '@/i18n/locale';
import { messagesFor } from '@/i18n/messages';
import type { PublishReadiness } from './api';
import type { EditorSection } from './sections';

// Each function takes the interface's language last, English by default, so
// a caller that passes none reads exactly as before.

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

/** 92 → "92%", 99.5 → "99.5%"; in Italian "99,5%". */
export function formatPercent(value: number, locale: Locale = 'en'): string {
  const rounded = Number(value.toFixed(2));
  return locale === 'en'
    ? `${rounded}%`
    : `${formatsFor(locale).number(rounded)}%`;
}

/** "3 things needed to publish", "1 thing needed to publish". */
export function thingsNeeded(count: number, locale: Locale = 'en'): string {
  return messagesFor(locale).catalogue.readiness.thingsNeeded(count);
}

/** The required checks, in the rail's order. */
export function requiredRows(
  readiness: PublishReadiness,
  locale: Locale = 'en',
): RequiredRow[] {
  const words = messagesFor(locale).catalogue.readiness;
  const { details, coverImage, sustainability, materials } = readiness;
  return [
    // Required to save a product at all, so always there.
    {
      label: words.basics,
      section: 'general',
      ok: true,
      note: '',
    },
    {
      label: words.details,
      section: 'general',
      ok: details.ok,
      note: details.ok ? '' : words.missing,
    },
    {
      label: words.coverImage,
      section: 'images',
      ok: coverImage.ok,
      note: coverImage.ok ? '' : words.missing,
    },
    {
      label: words.sustainability,
      section: 'sustainability',
      ok: sustainability.ok,
      note: sustainability.ok ? '' : words.filledOf5(sustainability.filled),
    },
    {
      label: words.materials,
      section: 'materials',
      ok: materials.ok,
      note:
        materials.count === 0
          ? words.noMaterials
          : formatPercent(materials.totalPercent, locale),
    },
  ];
}

/** Certifications, documents and gallery: counted, never required. */
export function optionalRows(
  readiness: PublishReadiness,
  locale: Locale = 'en',
): OptionalRow[] {
  const words = messagesFor(locale).catalogue.readiness;
  const { certifications, documents, galleryImages } = readiness;
  return [
    {
      label:
        certifications.count > 0
          ? words.certificationsCount(certifications.count)
          : words.certifications,
      section: 'certifications',
      warn: certifications.expired > 0,
      note:
        certifications.count === 0
          ? words.noCertifications
          : certifications.expired > 0
            ? words.expired(certifications.expired)
            : certifications.count === 1
              ? words.valid
              : words.allValid,
    },
    {
      label:
        documents.count > 0
          ? words.documentsCount(documents.count)
          : words.documents,
      section: 'documents',
      warn: false,
      note: documents.count > 0 ? '' : words.noDocuments,
    },
    {
      label: words.galleryImages,
      section: 'images',
      warn: false,
      note:
        galleryImages.count > 0
          ? String(galleryImages.count)
          : words.noGalleryImages,
    },
  ];
}

/** What the blocked publish dialog lists: only what's missing, each with its tab. */
export function blockedItems(
  readiness: PublishReadiness,
  locale: Locale = 'en',
): { label: string; section: EditorSection }[] {
  const words = messagesFor(locale).catalogue.readiness;
  const items: { label: string; section: EditorSection }[] = [];
  const { details, coverImage, sustainability, materials } = readiness;
  if (!details.ok) {
    const names = details.missing.map((key, i) =>
      i === 0 ? words.detailNames[key] : words.detailNames[key].toLowerCase(),
    );
    items.push({ label: joinAnd(names, words.and), section: 'general' });
  }
  if (!coverImage.ok)
    items.push({ label: words.coverImage, section: 'images' });
  if (!sustainability.ok) {
    items.push({
      label: words.sustainabilityNow(sustainability.filled),
      section: 'sustainability',
    });
  }
  if (!materials.ok) {
    items.push({
      label: words.materialsNow(formatPercent(materials.totalPercent, locale)),
      section: 'materials',
    });
  }
  return items;
}

/** ["A", "b", "c"] → "A, b and c" ("A, b e c" in Italian). */
function joinAnd(items: string[], and: string): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${and} ${items.at(-1)}`;
}
