import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/error';
import { errorMessage } from './error-message';

function apiError(status: number, detail?: string, retryAfter?: number) {
  return new ApiError(
    {
      type: 'about:blank',
      title: 'Refused',
      status,
      detail,
      instance: '/x',
      requestId: 'r',
    },
    retryAfter,
  );
}

const SENTENCE = 'Archived categories can’t be renamed.';

describe('errorMessage in English', () => {
  it('shows the API’s sentence alone for a 404 or 409, as before', () => {
    expect(errorMessage(apiError(409, SENTENCE), 'en')).toEqual({
      title: SENTENCE,
    });
    expect(errorMessage(apiError(404, 'Product not found.'), 'en')).toEqual({
      title: 'Product not found.',
    });
  });

  it.each([
    [apiError(403)],
    [apiError(413)],
    [apiError(429, undefined, 42)],
    [apiError(500)],
    [new TypeError('Failed to fetch')],
  ])('%#: asks to try again for anything else, as before', (cause) => {
    expect(errorMessage(cause, 'en')).toEqual({
      title: 'Couldn’t save your changes. Try again.',
    });
  });
});

describe('errorMessage in Italian', () => {
  it('puts an Italian heading over the API’s English sentence', () => {
    expect(errorMessage(apiError(409, SENTENCE), 'it')).toEqual({
      title: 'Impossibile completare l’operazione.',
      detail: SENTENCE,
    });
    expect(errorMessage(apiError(404, 'Product not found.'), 'it')).toEqual({
      title: 'Questo elemento non esiste più.',
      detail: 'Product not found.',
    });
  });

  it.each([
    [apiError(403), 'Non hai i permessi per farlo.'],
    [apiError(404), 'Questo elemento non esiste più.'],
    [apiError(413), 'Il file è troppo grande.'],
    [apiError(429), 'Troppe richieste. Riprova tra poco.'],
    [apiError(429, undefined, 42), 'Troppe richieste. Riprova tra 42 secondi.'],
    [apiError(503), 'Errore del server. Riprova tra poco.'],
    [apiError(422), 'Impossibile salvare le modifiche. Riprova.'],
    [
      new TypeError('Failed to fetch'),
      'Impossibile contattare il server. Controlla la connessione e riprova.',
    ],
  ])('%#: names the failure from its status', (cause, title) => {
    expect(errorMessage(cause, 'it')).toEqual({ title });
  });
});
