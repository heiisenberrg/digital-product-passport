// Runs before every test file (vitest.config.mts). Component tests opt into a
// DOM with `@vitest-environment happy-dom`; the rest run in Node.
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Vitest's globals are off, so Testing Library can't register this itself.
afterEach(() => {
  cleanup();
});
