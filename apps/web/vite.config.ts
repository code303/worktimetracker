import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: {
    // During development the backend runs separately; in production it serves the build itself.
    proxy: { '/api': 'http://127.0.0.1:3000' },
  },
  test: {
    environment: 'happy-dom',
    setupFiles: ['./src/test/setup.ts'],
    // Berlin must come from the code, not from the machine.
    env: { TZ: 'America/New_York' },
  },
});
