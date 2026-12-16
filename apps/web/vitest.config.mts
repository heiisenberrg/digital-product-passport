import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Resolves the `@/…` alias from tsconfig.json.
  resolve: { tsconfigPaths: true },
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    environment: 'node',
    // jest-dom's matchers and Testing Library's cleanup, for component tests.
    setupFiles: ['./src/test/setup.ts'],
  },
});
