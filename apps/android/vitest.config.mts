import { defineConfig } from 'vitest/config';

// Tests cover the logic without React Native: store, sync and reminders run in Node.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // A time zone far from Berlin makes any accidental use of the machine's local time fail.
    env: { TZ: 'America/New_York' },
  },
});
