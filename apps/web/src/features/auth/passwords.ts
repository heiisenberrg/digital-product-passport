import type { Locale } from '@/i18n/locale';
import { messagesFor } from '@/i18n/messages';

/** The API's rule for new passwords (auth.schemas.ts): at least 12 characters. */
export const PASSWORD_MIN = 12;

/**
 * The API's message when a new password is too short, or undefined when it's
 * long enough. In English unless `locale` says otherwise.
 */
export function passwordError(
  password: string,
  locale: Locale = 'en',
): string | undefined {
  return password.length < PASSWORD_MIN
    ? messagesFor(locale).shell.password.tooShort(PASSWORD_MIN)
    : undefined;
}
