import { describe, expect, it } from 'vitest';
import { en } from '@/i18n/messages/insights';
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
    expect(actionSummary(entry('PRODUCT_UPDATED'), 'en')).toBe(
      'Updated general information',
    );
    expect(
      actionSummary(
        entry('PASSPORT_PUBLISHED', { details: { version: 3 } }),
        'en',
      ),
    ).toBe('Published passport v3');
    expect(actionSummary(entry('PRODUCT_DELETED'), 'en')).toBe(
      'Deleted product Arctic Trail Shell Jacket',
    );
    expect(
      actionSummary(
        entry('CERTIFICATION_ADDED', {
          details: { name: 'Global Recycled Standard (GRS)' },
        }),
        'en',
      ),
    ).toBe('Added certification Global Recycled Standard (GRS)');
    expect(
      actionSummary(
        entry('IMAGE_REPLACED', { details: { image: 'cover' } }),
        'en',
      ),
    ).toBe('Replaced cover image');
    expect(
      actionSummary(
        entry('USER_CREATED', {
          entity: user('Sofia Lindqvist'),
          details: { role: 'EDITOR' },
        }),
        'en',
      ),
    ).toBe('Created user Sofia Lindqvist · Editor');
  });

  it('says plainly that someone signed in, naming no one else', () => {
    const signIn = entry('SIGNED_IN', { entity: user('Elena Rossi') });

    expect(actionSummary(signIn, 'en')).toBe('Signed in');
    expect(actionSummary(signIn, 'it')).toBe('Accesso effettuato');
    expect(activity(signIn, 'en')).toEqual({
      lead: 'signed in',
      entity: false,
    });
    expect(activity(signIn, 'it')).toEqual({
      lead: 'ha effettuato l’accesso',
      entity: false,
    });
  });

  it('says which change a user’s update was, when it was one', () => {
    const update = (changes: ProductHistoryEntry['changes']) =>
      actionSummary(
        entry('USER_UPDATED', { entity: user('Luca Ferrari'), changes }),
        'en',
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
    expect(historyPhrase(entry('MATERIALS_UPDATED'), 'en')).toBe(
      'updated materials',
    );
    expect(historyPhrase(entry('PRODUCT_CREATED'), 'en')).toBe(
      'created the product',
    );
    expect(
      historyPhrase(
        entry('PASSPORT_PUBLISHED', { details: { version: 1 } }),
        'en',
      ),
    ).toBe('published passport v1');
  });
});

describe('activity', () => {
  it('puts the entity’s name where the sentence needs it', () => {
    expect(activity(entry('PRODUCT_UPDATED'), 'en')).toEqual({
      lead: 'updated',
      entity: true,
    });
    expect(
      activity(entry('PASSPORT_PUBLISHED', { details: { version: 3 } }), 'en'),
    ).toEqual({ lead: 'published', entity: true, after: ' · version 3' });
    expect(
      activity(
        entry('USER_CREATED', {
          entity: user('Sofia Lindqvist'),
          details: { role: 'EDITOR' },
        }),
        'en',
      ),
    ).toEqual({ lead: 'added', entity: true, after: ' as Editor' });
    expect(activity(entry('PASSWORD_CHANGED'), 'en').entity).toBe(false);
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

describe('in Italian', () => {
  it('names the thing, then what happened to it, in the log', () => {
    expect(actionSummary(entry('MATERIALS_UPDATED'), 'it')).toBe(
      'Materiali aggiornati',
    );
    expect(actionSummary(entry('PRODUCT_DELETED'), 'it')).toBe(
      'Prodotto eliminato: Arctic Trail Shell Jacket',
    );
    expect(
      actionSummary(
        entry('PASSPORT_PUBLISHED', { details: { version: 3 } }),
        'it',
      ),
    ).toBe('Passaporto v3 pubblicato');
    expect(
      actionSummary(
        entry('USER_CREATED', {
          entity: user('Sofia Lindqvist'),
          details: { role: 'ADMIN' },
        }),
        'it',
      ),
    ).toBe('Utente creato: Sofia Lindqvist · Amministratore');
    expect(
      actionSummary(
        entry('USER_UPDATED', {
          entity: user('Luca Ferrari'),
          changes: [
            { field: 'status', before: 'active', after: 'deactivated' },
          ],
        }),
        'it',
      ),
    ).toBe('Utente disattivato: Luca Ferrari');
  });

  it('reads on from the person’s name with a whole verb', () => {
    expect(historyPhrase(entry('MATERIALS_UPDATED'), 'it')).toBe(
      'ha aggiornato i materiali',
    );
    expect(
      historyPhrase(
        entry('IMAGE_ADDED', { details: { image: 'cover' } }),
        'it',
      ),
    ).toBe('ha aggiunto l’immagine di copertina');
  });

  it('puts the entity’s name where the Italian sentence needs it', () => {
    expect(
      activity(entry('PASSPORT_PUBLISHED', { details: { version: 1 } }), 'it'),
    ).toEqual({ lead: 'ha pubblicato', entity: true, after: ' · versione 1' });
    expect(
      activity(
        entry('USER_CREATED', {
          entity: user('Sofia Lindqvist'),
          details: { role: 'EDITOR' },
        }),
        'it',
      ),
    ).toEqual({ lead: 'ha aggiunto', entity: true, after: ' come Editor' });
  });
});

describe('historyPhrase in English', () => {
  // Before Italian, the history was the log's summary with a small first
  // letter, but for the product's own creation, deletion and restoring. The
  // word file now spells each out: this keeps them the same.
  const OWN: Partial<Record<ProductHistoryEntry['action'], string>> = {
    PRODUCT_CREATED: 'created the product',
    PRODUCT_DELETED: 'deleted the product',
    PRODUCT_RESTORED: 'restored the product',
  };
  const lowerFirst = (text: string) =>
    text.charAt(0).toLowerCase() + text.slice(1);

  it('is still the summary, read on from a name, for every change', () => {
    const actions = Object.keys(
      en.audit.activity,
    ) as ProductHistoryEntry['action'][];
    const userChanges: ProductHistoryEntry['changes'][] = [
      [{ field: 'role', before: 'Editor', after: 'Administrator' }],
      [{ field: 'password', before: null, after: 'new password set' }],
      [{ field: 'status', before: 'active', after: 'deactivated' }],
      [{ field: 'status', before: 'deactivated', after: 'active' }],
      [],
    ];
    for (const action of actions) {
      for (const image of ['cover', 'gallery'] as const) {
        for (const changes of userChanges) {
          const one = entry(action, {
            details: { name: 'GRS', version: 2, image, role: 'EDITOR' },
            changes,
          });
          expect(historyPhrase(one, 'en')).toBe(
            OWN[action] ?? lowerFirst(actionSummary(one, 'en')),
          );
        }
      }
    }
  });
});
