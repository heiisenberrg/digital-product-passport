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
  if (typeof document !== 'undefined') {
    document.cookie = `${LOCALE_COOKIE}=; Max-Age=0; Path=/`;
    document.documentElement.lang = 'en';
    document.documentElement.removeAttribute(LOCALE_PENDING_ATTRIBUTE);
  }
});
