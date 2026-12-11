import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // A time zone far from Berlin makes any accidental use of the machine's local time fail.
    env: { TZ: 'America/New_York' },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/test-utils.ts'],
      thresholds: { lines: 100, functions: 100, statements: 100, branches: 95 },
    },
  },
});
