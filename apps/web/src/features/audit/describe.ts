import { ROLE_LABEL } from '@/features/auth/session';
import { sectionHref } from '@/features/products/sections';
import type { ProductHistoryEntry } from './api';

/** What every way of showing an entry needs; both kinds of entry have it. */
type Entry = Pick<
  ProductHistoryEntry,
  'action' | 'entity' | 'details' | 'changes'
>;

/**
 * The audit log's Action column: "Updated general information", "Published
 * passport v3", "Deleted product Fjord Fleece Mid Layer".
 */
export function actionSummary(entry: Entry): string {
  const { details, entity } = entry;
  const name = details.name ?? '';
  const image = details.image === 'cover' ? 'cover image' : 'gallery image';
  switch (entry.action) {
    case 'PRODUCT_CREATED':
      return `Created product ${entity.name}`;
    case 'PRODUCT_UPDATED':
      return 'Updated general information';
    case 'PRODUCT_DELETED':
      return `Deleted product ${entity.name}`;
    case 'PRODUCT_RESTORED':
      return `Restored product ${entity.name}`;
    case 'MATERIALS_UPDATED':
      return 'Updated materials';
    case 'SUSTAINABILITY_UPDATED':
      return 'Updated sustainability';
    case 'IMAGE_ADDED':
      return `Added ${image}`;
    case 'IMAGE_REPLACED':
      return `Replaced ${image}`;
    case 'IMAGE_UPDATED':
      return `Updated ${image} alt text`;
    case 'IMAGE_REMOVED':
      return `Removed ${image}`;
    case 'IMAGES_REORDERED':
      return 'Reordered gallery images';
    case 'CERTIFICATION_ADDED':
      return `Added certification ${name}`;
    case 'CERTIFICATION_UPDATED':
      return `Updated certification ${name}`;
    case 'CERTIFICATION_REMOVED':
      return `Removed certification ${name}`;
    case 'DOCUMENT_ADDED':
      return `Added document ${name}`;
    case 'DOCUMENT_REPLACED':
      return `Replaced document ${name}`;
    case 'DOCUMENT_UPDATED':
      return `Updated document ${name}`;
    case 'DOCUMENT_REMOVED':
      return `Removed document ${name}`;
    case 'PASSPORT_PUBLISHED':
      return `Published passport v${details.version}`;
    case 'PASSPORT_UNPUBLISHED':
      return `Unpublished passport v${details.version}`;
    case 'USER_CREATED':
      return details.role
        ? `Created user ${entity.name} · ${ROLE_LABEL[details.role]}`
        : `Created user ${entity.name}`;
    case 'USER_UPDATED':
      return userUpdate(entry);
    case 'PASSWORD_CHANGED':
      return 'Changed their password';
    case 'CATEGORY_CREATED':
      return `Created category ${entity.name}`;
    case 'CATEGORY_RENAMED':
      return `Renamed category ${entity.name}`;
    case 'CATEGORY_ARCHIVED':
      return `Archived category ${entity.name}`;
    case 'ORGANIZATION_UPDATED':
      return 'Updated organization profile';
    case 'LOGO_UPDATED':
      return 'Updated logo';
    case 'LOGO_REMOVED':
      return 'Removed logo';
  }
}

/** "Changed role of Luca Ferrari", "Deactivated …", or "Updated user …". */
function userUpdate({ entity, changes }: Entry): string {
  const fields = changes.map((change) => change.field);
  const only = (field: string) => fields.length === 1 && fields[0] === field;
  if (only('role')) return `Changed role of ${entity.name}`;
  if (only('password')) return `Set a new password for ${entity.name}`;
  if (only('status')) {
    return changes[0]?.after === 'deactivated'
      ? `Deactivated ${entity.name}`
      : `Reactivated ${entity.name}`;
  }
  return `Updated user ${entity.name}`;
}

/**
 * A product's history, after the person's name: "updated general
 * information", "published passport v3", "created the product".
 */
export function historyPhrase(entry: Entry): string {
  switch (entry.action) {
    case 'PRODUCT_CREATED':
      return 'created the product';
    case 'PRODUCT_DELETED':
      return 'deleted the product';
    case 'PRODUCT_RESTORED':
      return 'restored the product';
    default: {
      const summary = actionSummary(entry);
      return summary.charAt(0).toLowerCase() + summary.slice(1);
    }
  }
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

const PRODUCT_LEADS: Partial<Record<Entry['action'], string>> = {
  PRODUCT_CREATED: 'created',
  PRODUCT_UPDATED: 'updated',
  PRODUCT_DELETED: 'deleted',
  PRODUCT_RESTORED: 'restored',
  MATERIALS_UPDATED: 'updated the materials of',
  SUSTAINABILITY_UPDATED: 'updated the sustainability figures of',
  IMAGE_ADDED: 'added an image to',
  IMAGE_REPLACED: 'replaced the cover image of',
  IMAGE_UPDATED: 'updated an image of',
  IMAGE_REMOVED: 'removed an image from',
  IMAGES_REORDERED: 'reordered the gallery of',
  CERTIFICATION_ADDED: 'added a certification to',
  CERTIFICATION_UPDATED: 'updated a certification of',
  CERTIFICATION_REMOVED: 'removed a certification from',
  DOCUMENT_ADDED: 'added a document to',
  DOCUMENT_REPLACED: 'replaced a document of',
  DOCUMENT_UPDATED: 'updated a document of',
  DOCUMENT_REMOVED: 'removed a document from',
  PASSPORT_UNPUBLISHED: 'unpublished',
};

export function activity(entry: Entry): Activity {
  const { action, details } = entry;
  if (action === 'PASSPORT_PUBLISHED') {
    return {
      lead: 'published',
      entity: true,
      after: ` · version ${details.version}`,
    };
  }
  const productLead = PRODUCT_LEADS[action];
  if (productLead) return { lead: productLead, entity: true };
  switch (action) {
    case 'USER_CREATED':
      return {
        lead: 'added',
        entity: true,
        after: details.role ? ` as ${ROLE_LABEL[details.role]}` : '',
      };
    case 'USER_UPDATED':
      return { lead: 'updated the account of', entity: true };
    case 'PASSWORD_CHANGED':
      return { lead: 'changed their password', entity: false };
    case 'CATEGORY_CREATED':
      return { lead: 'created the category', entity: true };
    case 'CATEGORY_RENAMED':
      return { lead: 'renamed a category to', entity: true };
    case 'CATEGORY_ARCHIVED':
      return { lead: 'archived the category', entity: true };
    case 'LOGO_UPDATED':
      return { lead: 'updated the logo', entity: false };
    case 'LOGO_REMOVED':
      return { lead: 'removed the logo', entity: false };
    default:
      return { lead: 'updated the organization profile', entity: false };
  }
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
