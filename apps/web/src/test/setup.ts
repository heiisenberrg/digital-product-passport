// Runs before every test file (vitest.config.mts). Component tests opt into a
// DOM with `@vitest-environment happy-dom`; the rest run in Node.
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { LOCALE_COOKIE, LOCALE_PENDING_ATTRIBUTE } from '@/i18n/locale';

// Vitest's globals are off, so Testing Library can't register this itself.
afterEach(() => {
  cleanup();
  // A language a test switched to would carry on into the next: forget it.
  // A date in the past, not Max-Age=0: happy-dom keeps a cookie that expires
  // "now" until a millisecond has passed, and an empty one reads as English.
  if (typeof document !== 'undefined') {
    document.cookie = `${LOCALE_COOKIE}=; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/`;
    document.documentElement.lang = 'en';
    document.documentElement.removeAttribute(LOCALE_PENDING_ATTRIBUTE);
  }
});
