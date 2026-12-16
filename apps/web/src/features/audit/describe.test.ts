import { describe, expect, it } from 'vitest';
import type { ProductHistoryEntry } from './api';
import { actionSummary, activity, entityHref, historyPhrase } from './describe';

const PRODUCT = '9c1d36d2-53de-493e-9624-6c1ebc8b1243';

function entry(
  action: ProductHistoryEntry['action'],
  overrides: Partial<ProductHistoryEntry> = {},
): ProductHistoryEntry {
  return {
    id: '00000000-0000-4000-8000-000000000001',
    at: '2026-12-13T09:39:00.000Z',
    actor: { id: '00000000-0000-4000-8000-000000000002', name: 'Elena Rossi' },
    action,
    entity: {
      type: 'product',
      id: PRODUCT,
      name: 'Arctic Trail Shell Jacket',
      deleted: false,
    },
    details: {},
    changes: [],
    requestId: 'req_8f3a21c4',
    ...overrides,
  };
}

const user = (name: string) => ({
  type: 'user' as const,
  id: '00000000-0000-4000-8000-000000000003',
  name,
  deleted: false,
});

describe('actionSummary', () => {
  it('says what was done, naming what the entity alone doesn’t', () => {
    expect(actionSummary(entry('PRODUCT_UPDATED'))).toBe(
      'Updated general information',
    );
    expect(
      actionSummary(entry('PASSPORT_PUBLISHED', { details: { version: 3 } })),
    ).toBe('Published passport v3');
    expect(actionSummary(entry('PRODUCT_DELETED'))).toBe(
      'Deleted product Arctic Trail Shell Jacket',
    );
    expect(
      actionSummary(
        entry('CERTIFICATION_ADDED', {
          details: { name: 'Global Recycled Standard (GRS)' },
        }),
      ),
    ).toBe('Added certification Global Recycled Standard (GRS)');
    expect(
      actionSummary(entry('IMAGE_REPLACED', { details: { image: 'cover' } })),
    ).toBe('Replaced cover image');
    expect(
      actionSummary(
        entry('USER_CREATED', {
          entity: user('Sofia Lindqvist'),
          details: { role: 'EDITOR' },
        }),
      ),
    ).toBe('Created user Sofia Lindqvist · Editor');
  });

  it('says which change a user’s update was, when it was one', () => {
    const update = (changes: ProductHistoryEntry['changes']) =>
      actionSummary(
        entry('USER_UPDATED', { entity: user('Luca Ferrari'), changes }),
      );
    expect(
      update([{ field: 'role', before: 'Editor', after: 'Administrator' }]),
    ).toBe('Changed role of Luca Ferrari');
    expect(
      update([{ field: 'status', before: 'active', after: 'deactivated' }]),
    ).toBe('Deactivated Luca Ferrari');
    expect(
      update([
        { field: 'role', before: 'Editor', after: 'Administrator' },
        { field: 'password', before: null, after: 'new password set' },
      ]),
    ).toBe('Updated user Luca Ferrari');
  });
});

describe('historyPhrase', () => {
  it('reads on from the person’s name', () => {
    expect(historyPhrase(entry('MATERIALS_UPDATED'))).toBe('updated materials');
    expect(historyPhrase(entry('PRODUCT_CREATED'))).toBe('created the product');
    expect(
      historyPhrase(entry('PASSPORT_PUBLISHED', { details: { version: 1 } })),
    ).toBe('published passport v1');
  });
});

describe('activity', () => {
  it('puts the entity’s name where the sentence needs it', () => {
    expect(activity(entry('PRODUCT_UPDATED'))).toEqual({
      lead: 'updated',
      entity: true,
    });
    expect(
      activity(entry('PASSPORT_PUBLISHED', { details: { version: 3 } })),
    ).toEqual({ lead: 'published', entity: true, after: ' · version 3' });
    expect(
      activity(
        entry('USER_CREATED', {
          entity: user('Sofia Lindqvist'),
          details: { role: 'EDITOR' },
        }),
      ),
    ).toEqual({ lead: 'added', entity: true, after: ' as Editor' });
    expect(activity(entry('PASSWORD_CHANGED')).entity).toBe(false);
  });
});

describe('entityHref', () => {
  it('opens the product’s section that changed', () => {
    expect(entityHref(entry('PRODUCT_UPDATED'))).toBe(
      `/products/${PRODUCT}/edit`,
    );
    expect(entityHref(entry('MATERIALS_UPDATED'))).toBe(
      `/products/${PRODUCT}/materials`,
    );
    expect(entityHref(entry('DOCUMENT_ADDED'))).toBe(
      `/products/${PRODUCT}/documents`,
    );
  });

  it('opens the deleted products for one deleted since', () => {
    expect(
      entityHref(
        entry('PRODUCT_DELETED', {
          entity: {
            type: 'product',
            id: PRODUCT,
            name: 'Fjord Fleece Mid Layer',
            deleted: true,
          },
        }),
      ),
    ).toBe('/products/deleted');
  });

  it('opens the page that lists users and categories', () => {
    expect(
      entityHref(entry('USER_CREATED', { entity: user('Sofia Lindqvist') })),
    ).toBe('/users');
  });
});
