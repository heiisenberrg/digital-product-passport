import { sectionHref } from '@/features/products/sections';
import type { Locale } from '@/i18n/locale';
import { messagesFor } from '@/i18n/messages';
import type { AuditParts, AuditSentence } from '@/i18n/messages/insights';
import type { ProductHistoryEntry } from './api';

/** What every way of showing an entry needs; both kinds of entry have it. */
type Entry = Pick<
  ProductHistoryEntry,
  'action' | 'entity' | 'details' | 'changes'
>;

// Each language words a sentence its own way, so the sentences live in the
// word file (messages/insights.ts), one per kind of change. These functions
// pick the sentence and what it names; `locale` is English unless given.

/**
 * Which sentence tells an entry: its action, or for a user's update that
 * changed one thing only, that change ("Changed role of Luca Ferrari").
 */
function sentenceOf({ action, changes }: Entry): AuditSentence {
  if (action !== 'USER_UPDATED') return action;
  const fields = changes.map((change) => change.field);
  const only = (field: string) => fields.length === 1 && fields[0] === field;
  if (only('role')) return 'ROLE_CHANGED';
  if (only('password')) return 'PASSWORD_SET';
  if (only('status')) {
    return changes[0]?.after === 'deactivated'
      ? 'USER_DEACTIVATED'
      : 'USER_REACTIVATED';
  }
  return 'USER_UPDATED';
}

/** What an entry's sentence can name. Names are data, inserted as they are. */
function partsOf({ entity, details }: Entry, locale: Locale): AuditParts {
  const { common } = messagesFor(locale);
  const roles = { ADMIN: common.administrator, EDITOR: common.editor };
  return {
    entity: entity.name,
    name: details.name ?? '',
    version: details.version,
    cover: details.image === 'cover',
    role: details.role ? roles[details.role] : undefined,
  };
}

/**
 * The audit log's Action column: "Updated general information", "Published
 * passport v3", "Deleted product Fjord Fleece Mid Layer".
 */
export function actionSummary(entry: Entry, locale: Locale = 'en'): string {
  const { summary } = messagesFor(locale).insights.audit;
  return summary[sentenceOf(entry)](partsOf(entry, locale));
}

/**
 * A product's history, after the person's name: "updated general
 * information", "published passport v3", "created the product".
 */
export function historyPhrase(entry: Entry, locale: Locale = 'en'): string {
  const { history } = messagesFor(locale).insights.audit;
  return history[sentenceOf(entry)](partsOf(entry, locale));
}

/**
 * The dashboard's Recent activity, around the entity's name: "updated" Arctic
 * Trail Shell Jacket, "published" … " · version 3", "added" Sofia Lindqvist
 * " as Editor". `entity` is false when the sentence names nothing.
 */
export interface Activity {
  lead: string;
  entity: boolean;
  after?: string;
}

/** The entries whose sentence names nothing: "changed their password", "signed in". */
const UNNAMED: ReadonlySet<Entry['action']> = new Set([
  'PASSWORD_CHANGED',
  'ORGANIZATION_UPDATED',
  'LOGO_UPDATED',
  'LOGO_REMOVED',
  'SIGNED_IN',
]);

export function activity(entry: Entry, locale: Locale = 'en'): Activity {
  const words = messagesFor(locale).insights.audit;
  const { action } = entry;
  const lead = words.activity[action];
  const { version, role } = partsOf(entry, locale);
  if (action === 'PASSPORT_PUBLISHED') {
    return { lead, entity: true, after: words.publishedVersion(version) };
  }
  if (action === 'USER_CREATED') {
    return { lead, entity: true, after: role ? words.addedAs(role) : '' };
  }
  return { lead, entity: !UNNAMED.has(action) };
}

/** The editor section a product change was made in. */
const SECTION_OF = {
  MATERIALS_UPDATED: 'materials',
  SUSTAINABILITY_UPDATED: 'sustainability',
  IMAGE_ADDED: 'images',
  IMAGE_REPLACED: 'images',
  IMAGE_UPDATED: 'images',
  IMAGE_REMOVED: 'images',
  IMAGES_REORDERED: 'images',
  CERTIFICATION_ADDED: 'certifications',
  CERTIFICATION_UPDATED: 'certifications',
  CERTIFICATION_REMOVED: 'certifications',
  DOCUMENT_ADDED: 'documents',
  DOCUMENT_REPLACED: 'documents',
  DOCUMENT_UPDATED: 'documents',
  DOCUMENT_REMOVED: 'documents',
} as const satisfies Partial<Record<Entry['action'], string>>;

/**
 * Where an entry's entity is now: the product's section that changed (the
 * deleted products when it has been deleted since), the Users or Categories
 * page, or the organization's profile.
 */
export function entityHref(entry: Entry): string {
  const { entity, action } = entry;
  switch (entity.type) {
    case 'product':
      if (entity.deleted) return '/products/deleted';
      return sectionHref(
        entity.id,
        action in SECTION_OF
          ? SECTION_OF[action as keyof typeof SECTION_OF]
          : 'general',
      );
    case 'user':
      return '/users';
    case 'category':
      return '/categories';
    case 'organization':
      return '/organization';
  }
}
