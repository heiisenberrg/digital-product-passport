import type { Locale } from '@/i18n/locale';
import { messagesFor } from '@/i18n/messages';
import { ApiError } from '@/lib/api/error';

export interface ErrorMessage {
  /** The heading. */
  title: string;
  /** The API's own sentence under the heading, as it wrote it (English). */
  detail?: string;
}

/**
 * What an error toast says about `cause`.
 *
 * A duplicate, a conflict or a missing record comes with a sentence written
 * for people ("Archived categories can’t be renamed."), and trying again won't
 * change it. English shows that sentence alone, as it always has. The API
 * writes it in English, so Italian puts an Italian heading over it.
 *
 * Anything else: English says to try again, as it always has; Italian says
 * what went wrong, from the status.
 */
export function errorMessage(cause: unknown, locale: Locale): ErrorMessage {
  const words = messagesFor(locale).shell.errors;
  // No answer at all: offline, or the server is down.
  if (!(cause instanceof ApiError)) return { title: words.network };

  const { status, body } = cause;
  if ((status === 404 || status === 409) && body.detail) {
    if (locale === 'en') return { title: body.detail };
    return {
      title: status === 404 ? words.notFound : words.conflict,
      detail: body.detail,
    };
  }
  if (status === 403) return { title: words.forbidden };
  if (status === 404) return { title: words.notFound };
  if (status === 409) return { title: words.conflict };
  if (status === 413) return { title: words.tooLarge };
  if (status === 429) return { title: words.tooManyRequests(cause.retryAfter) };
  if (status >= 500) return { title: words.serverError };
  return { title: words.saveFailed };
}
