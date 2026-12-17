import type { PublicPassport } from '@/features/products/api';
import { type Formats, formatsFor } from '@/i18n/format';
import type { Locale } from '@/i18n/locale';
import { type Messages, messagesFor } from '@/i18n/messages';

/**
 * What changed between two passport contents: two published versions, or the
 * live one and the saved changes. Pure, and worded for the Compare page: each
 * section says what was added, removed or changed, item by item, in the
 * language asked for.
 */

/** A run of text in a word diff. */
export interface Piece {
  text: string;
  change: 'same' | 'added' | 'removed';
}

/** One value that changed. Null is "not set". */
export interface ValueChange {
  /** Empty when the item's name says what the value is (a material's share). */
  label: string;
  before: string | null;
  after: string | null;
}

/** An item of a list (a material, a certification, a document). */
export type ItemChange =
  | { kind: 'added' | 'removed'; name: string; detail: string }
  | { kind: 'changed'; name: string; changes: ValueChange[] };

export interface ImageRef {
  url: string;
  altText: string | null;
}

export interface PassportDiff {
  general: { fields: ValueChange[]; description: Piece[] | null };
  materials: {
    items: ItemChange[];
    totals: { before: number; after: number };
  };
  sustainability: ValueChange[];
  certifications: ItemChange[];
  documents: ItemChange[];
  images: {
    cover:
      | {
          kind: 'added' | 'removed' | 'replaced';
          before: ImageRef | null;
          after: ImageRef | null;
        }
      | { kind: 'altText'; before: string | null; after: string | null }
      | null;
    gallery: {
      added: ImageRef[];
      removed: ImageRef[];
      reordered: boolean;
      /** Images in both whose description changed; `position` counts from 1. */
      altTexts: {
        url: string;
        position: number;
        before: string | null;
        after: string | null;
      }[];
    };
  };
  /** The issuer's name, site, colour and logo, frozen with each version. */
  organization: ValueChange[];
}

export type SectionKey = keyof PassportDiff;

/** The editor's tab order, then the issuer. */
export const SECTION_ORDER: readonly SectionKey[] = [
  'general',
  'materials',
  'sustainability',
  'certifications',
  'documents',
  'images',
  'organization',
];

/** The labels' words and the values' formats, in one language. */
interface Wording {
  w: Messages['publishing']['changes'];
  /** The document slots' names, shared with the product list. */
  documentNames: Messages['catalogue']['documentNames'];
  fmt: Formats;
}

/** Labels and values ("Production date", "14 Sep 2026") in `locale`; English by default. */
export function diffPassports(
  before: PublicPassport,
  after: PublicPassport,
  locale: Locale = 'en',
): PassportDiff {
  const wording: Wording = {
    w: messagesFor(locale).publishing.changes,
    documentNames: messagesFor(locale).catalogue.documentNames,
    fmt: formatsFor(locale),
  };
  return {
    general: general(before, after, wording),
    materials: materials(before, after, wording),
    sustainability: sustainability(before, after, wording),
    certifications: certifications(before, after, wording),
    documents: documents(before, after, wording),
    images: images(before, after),
    organization: organization(before, after, wording),
  };
}

export function sectionChanged(diff: PassportDiff, key: SectionKey): boolean {
  switch (key) {
    case 'general':
      return (
        diff.general.fields.length > 0 || diff.general.description !== null
      );
    case 'materials':
      return diff.materials.items.length > 0;
    case 'images': {
      const { cover, gallery } = diff.images;
      return (
        cover !== null ||
        gallery.added.length > 0 ||
        gallery.removed.length > 0 ||
        gallery.reordered ||
        gallery.altTexts.length > 0
      );
    }
    default:
      return diff[key].length > 0;
  }
}

/** The sections in order, changed ones first; the issuer only when it changed. */
export function orderedSections(
  diff: PassportDiff,
): { key: SectionKey; changed: boolean }[] {
  const all = SECTION_ORDER.map((key) => ({
    key,
    changed: sectionChanged(diff, key),
  })).filter((section) => section.changed || section.key !== 'organization');
  return [
    ...all.filter((section) => section.changed),
    ...all.filter((section) => !section.changed),
  ];
}

function general(
  before: PublicPassport,
  after: PublicPassport,
  { w, fmt }: Wording,
) {
  const a = before.product;
  const b = after.product;
  const fields = [
    value(w.name, a.name, b.name),
    value(w.sku, a.sku, b.sku),
    value(w.serialNumber, a.serialNumber, b.serialNumber),
    value(w.category, a.category, b.category),
    value(
      w.productionDate,
      a.productionDate && fmt.day(a.productionDate),
      b.productionDate && fmt.day(b.productionDate),
    ),
    value(
      w.countryOfOrigin,
      a.originCountry && fmt.country(a.originCountry),
      b.originCountry && fmt.country(b.originCountry),
    ),
  ].filter((change) => change !== null);
  const description =
    (a.description ?? '') === (b.description ?? '')
      ? null
      : diffWords(a.description ?? '', b.description ?? '');
  return { fields, description };
}

function materials(
  before: PublicPassport,
  after: PublicPassport,
  { w, fmt }: Wording,
) {
  type Material = PublicPassport['materials'][number];
  const share = (material: Material) => `${fmt.number(material.percentage)}%`;
  const items = diffList(
    before.materials,
    after.materials,
    (material) => material.name.trim().toLowerCase(),
    (material) => material.name,
    share,
    (a, b) =>
      [
        // Matched by name in any case, so "Cotton" → "cotton" is a change.
        value(w.name, a.name, b.name),
        value('', share(a), share(b)),
        value(
          w.origin,
          a.originCountry && fmt.country(a.originCountry),
          b.originCountry && fmt.country(b.originCountry),
        ),
        value(w.recyclable, yesNo(a.isRecyclable, w), yesNo(b.isRecyclable, w)),
      ].filter((change) => change !== null),
  );
  const total = (list: Material[]) =>
    Math.round(
      list.reduce((sum, material) => sum + material.percentage, 0) * 100,
    ) / 100;
  return {
    items,
    totals: { before: total(before.materials), after: total(after.materials) },
  };
}

type FigureKey =
  | 'carbonFootprintKgCo2e'
  | 'waterConsumptionLiters'
  | 'recycledContentPct'
  | 'repairabilityScore';

function sustainability(
  before: PublicPassport,
  after: PublicPassport,
  { w, fmt }: Wording,
) {
  const a = before.sustainability;
  const b = after.sustainability;
  const figures: { key: FigureKey; label: string; unit: string }[] = [
    {
      key: 'carbonFootprintKgCo2e',
      label: w.carbonFootprint,
      unit: ' kg CO₂e',
    },
    {
      key: 'waterConsumptionLiters',
      label: w.waterConsumption,
      unit: w.litres,
    },
    { key: 'recycledContentPct', label: w.recycledMaterial, unit: '%' },
    { key: 'repairabilityScore', label: w.repairabilityScore, unit: ' / 10' },
  ];
  const figure = (
    values: PublicPassport['sustainability'],
    key: FigureKey,
    unit: string,
  ) => {
    const number = values?.[key];
    return number == null ? null : `${fmt.number(number)}${unit}`;
  };
  return [
    ...figures.map(({ key, label, unit }) =>
      value(label, figure(a, key, unit), figure(b, key, unit)),
    ),
    value(
      w.recyclableProduct,
      a?.isRecyclable == null ? null : yesNo(a.isRecyclable, w),
      b?.isRecyclable == null ? null : yesNo(b.isRecyclable, w),
    ),
  ].filter((change) => change !== null);
}

function certifications(
  before: PublicPassport,
  after: PublicPassport,
  { w, fmt }: Wording,
) {
  type Certification = PublicPassport['certifications'][number];
  const validity = (certification: Certification) =>
    certification.expiryDate
      ? w.validUntil(fmt.day(certification.expiryDate))
      : w.noExpiry;
  return diffList(
    before.certifications,
    after.certifications,
    (certification) => certification.name.trim().toLowerCase(),
    (certification) => certification.name,
    (certification) =>
      `${certification.issuingAuthority} · ${validity(certification)}`,
    (a, b) =>
      [
        value(w.name, a.name, b.name),
        value(w.issuedBy, a.issuingAuthority, b.issuingAuthority),
        value(w.issued, fmt.day(a.issueDate), fmt.day(b.issueDate)),
        value(
          w.validUntilLabel,
          a.expiryDate && fmt.day(a.expiryDate),
          b.expiryDate && fmt.day(b.expiryDate),
        ),
        a.file.url === b.file.url
          ? null
          : { label: w.certificate, before: a.file.name, after: b.file.name },
      ].filter((change) => change !== null),
  );
}

function documents(
  before: PublicPassport,
  after: PublicPassport,
  { w, documentNames, fmt }: Wording,
) {
  type Document = PublicPassport['documents'][number];
  const file = (document: Document) =>
    `${fileType(document.file.contentType)} · ${fmt.fileSize(document.file.sizeBytes)}`;
  return diffList(
    before.documents,
    after.documents,
    (document) => document.kind,
    (document) => documentNames[document.kind],
    file,
    (a, b) =>
      [
        value(w.title, a.title, b.title),
        a.file.url === b.file.url
          ? null
          : { label: w.file, before: file(a), after: file(b) },
      ].filter((change) => change !== null),
  );
}

function images(
  before: PublicPassport,
  after: PublicPassport,
): PassportDiff['images'] {
  const a = before.coverImage;
  const b = after.coverImage;
  let cover: PassportDiff['images']['cover'] = null;
  if (a && b && a.url !== b.url) {
    cover = { kind: 'replaced', before: a, after: b };
  } else if (!a && b) {
    cover = { kind: 'added', before: null, after: b };
  } else if (a && !b) {
    cover = { kind: 'removed', before: a, after: null };
  } else if (a && b && a.altText !== b.altText) {
    cover = { kind: 'altText', before: a.altText, after: b.altText };
  }

  const urlsBefore = new Set(before.gallery.map((image) => image.url));
  const urlsAfter = new Set(after.gallery.map((image) => image.url));
  const kept = (list: ImageRef[], other: Set<string>) =>
    list.filter((image) => other.has(image.url)).map((image) => image.url);
  const keptBefore = kept(before.gallery, urlsAfter);
  const keptAfter = kept(after.gallery, urlsBefore);
  const altTexts = after.gallery.flatMap((image, index) => {
    const old = before.gallery.find((other) => other.url === image.url);
    return old && old.altText !== image.altText
      ? [
          {
            url: image.url,
            position: index + 1,
            before: old.altText,
            after: image.altText,
          },
        ]
      : [];
  });
  return {
    cover,
    gallery: {
      added: after.gallery.filter((image) => !urlsBefore.has(image.url)),
      removed: before.gallery.filter((image) => !urlsAfter.has(image.url)),
      reordered: keptBefore.some((url, i) => url !== keptAfter[i]),
      altTexts,
    },
  };
}

function organization(
  before: PublicPassport,
  after: PublicPassport,
  { w }: Wording,
) {
  const a = before.organization;
  const b = after.organization;
  const logoA = a.logo?.url ?? null;
  const logoB = b.logo?.url ?? null;
  return [
    value(w.name, a.name, b.name),
    value(w.website, a.website, b.website),
    value(w.brandColour, a.brandColor, b.brandColor),
    logoA === logoB
      ? null
      : {
          label: w.logo,
          before: logoA && w.logo,
          after: logoB && (logoA ? w.newLogo : w.logo),
        },
  ].filter((change) => change !== null);
}

/**
 * Items matched by `identity`: added, removed, or changed (`compare` finds
 * what). In the newer list's order, then what was removed.
 */
function diffList<T>(
  before: readonly T[],
  after: readonly T[],
  identity: (item: T) => string,
  name: (item: T) => string,
  detail: (item: T) => string,
  compare: (a: T, b: T) => ValueChange[],
): ItemChange[] {
  const unmatched = [...before];
  const changes: ItemChange[] = [];
  for (const item of after) {
    const index = unmatched.findIndex(
      (old) => identity(old) === identity(item),
    );
    const [old] = index === -1 ? [] : unmatched.splice(index, 1);
    if (old === undefined) {
      changes.push({ kind: 'added', name: name(item), detail: detail(item) });
      continue;
    }
    const found = compare(old, item);
    if (found.length > 0) {
      changes.push({ kind: 'changed', name: name(item), changes: found });
    }
  }
  for (const item of unmatched) {
    changes.push({ kind: 'removed', name: name(item), detail: detail(item) });
  }
  return changes;
}

function value(
  label: string,
  before: string | null,
  after: string | null,
): ValueChange | null {
  return before === after ? null : { label, before, after };
}

function yesNo(flag: boolean, w: Wording['w']): string {
  return flag ? w.yes : w.no;
}

/** "application/pdf" → "PDF", "image/png" → "PNG". */
export function fileType(contentType: string): string {
  const subtype = contentType.split('/')[1] ?? contentType;
  return (subtype.split(/[+;]/)[0] ?? subtype).toUpperCase();
}

/**
 * A word diff: what was kept, removed and added, in reading order. Words,
 * spaces and punctuation are the units. A space between two changes joins
 * them, so a rewritten phrase reads as one removal and one addition rather
 * than alternating words.
 */
export function diffWords(before: string, after: string): Piece[] {
  const a = tokens(before);
  const b = tokens(after);
  // The common start and end need no table.
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) {
    start++;
  }
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);

  // at(i, j): the longest common run of midA[i:] and midB[j:].
  const width = midB.length + 1;
  const table = new Uint32Array((midA.length + 1) * width);
  const at = (i: number, j: number) => table[i * width + j] ?? 0;
  for (let i = midA.length - 1; i >= 0; i--) {
    for (let j = midB.length - 1; j >= 0; j--) {
      table[i * width + j] =
        midA[i] === midB[j]
          ? at(i + 1, j + 1) + 1
          : Math.max(at(i + 1, j), at(i, j + 1));
    }
  }

  const pieces: Piece[] = a
    .slice(0, start)
    .map((text) => ({ text, change: 'same' }));
  let i = 0;
  let j = 0;
  while (i < midA.length || j < midB.length) {
    const left = midA[i];
    const right = midB[j];
    if (left !== undefined && left === right) {
      pieces.push({ text: left, change: 'same' });
      i++;
      j++;
    } else if (
      left !== undefined &&
      (right === undefined || at(i + 1, j) >= at(i, j + 1))
    ) {
      pieces.push({ text: left, change: 'removed' });
      i++;
    } else if (right !== undefined) {
      pieces.push({ text: right, change: 'added' });
      j++;
    }
  }
  for (const text of a.slice(endA)) pieces.push({ text, change: 'same' });
  return merge(slideLeft(pieces));
}

function tokens(text: string): string[] {
  return (
    text.match(/\s+|[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*|[^\s\p{L}\p{N}]/gu) ??
    []
  );
}

/**
 * Moves a change that ends in a space before an identical kept space, so
 * "waterproof shell" → "waterproof, breathable shell" marks ", breathable"
 * rather than ", breathable ". Both sides read the same either way.
 */
function slideLeft(pieces: Piece[]): Piece[] {
  const out = pieces.map((piece) => ({ ...piece }));
  for (let end = 0; end < out.length; end++) {
    const kind = out[end]?.change;
    if (kind === undefined || kind === 'same') continue;
    if (out[end + 1]?.change === kind) continue;
    // out[first..last] is one run of `kind`.
    let last = end;
    let first = end;
    while (out[first - 1]?.change === kind) first--;
    while (first > 0) {
      const before = out[first - 1] as Piece;
      const tail = out[last] as Piece;
      if (
        before.change !== 'same' ||
        before.text !== tail.text ||
        !/^\s+$/.test(tail.text)
      ) {
        break;
      }
      before.change = kind;
      tail.change = 'same';
      first--;
      last--;
    }
  }
  return out;
}

/**
 * Groups each rewritten stretch as its removals then its additions, so it
 * reads "old new", and joins neighbours of one kind. A space inside a
 * rewritten stretch belongs to both sides.
 */
function merge(pieces: Piece[]): Piece[] {
  const ordered: Piece[] = [];
  let removed: Piece[] = [];
  let added: Piece[] = [];
  const flush = () => {
    ordered.push(...removed, ...added);
    removed = [];
    added = [];
  };
  pieces.forEach((piece, k) => {
    const next = pieces[k + 1];
    const inStretch =
      piece.change === 'same' &&
      /^\s+$/.test(piece.text) &&
      removed.length > 0 &&
      added.length > 0 &&
      next !== undefined &&
      next.change !== 'same';
    if (inStretch) {
      removed.push({ text: piece.text, change: 'removed' });
      added.push({ text: piece.text, change: 'added' });
    } else if (piece.change === 'removed') {
      removed.push(piece);
    } else if (piece.change === 'added') {
      added.push(piece);
    } else {
      flush();
      ordered.push(piece);
    }
  });
  flush();

  const joined: Piece[] = [];
  for (const piece of ordered) {
    const last = joined.at(-1);
    if (last && last.change === piece.change) last.text += piece.text;
    else joined.push({ ...piece });
  }
  return joined;
}
