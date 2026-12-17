import type { ReactNode } from 'react';
import type { ApiError } from '@/lib/api/error';

/**
 * A sentence the API wrote, which is always English: marked so, so that on an
 * Italian page a screen reader reads it as English. Words from the message
 * files don't need it: they are in the page's language.
 */
export function ApiText({ children }: { children: string }) {
  return <span lang="en">{children}</span>;
}

/** The API's message for one form field, as <ApiText>; undefined if none. */
export function apiFieldError(
  error: ApiError | null | undefined,
  path: string,
): ReactNode {
  const message = error?.fieldError(path);
  return message ? <ApiText>{message}</ApiText> : undefined;
}
