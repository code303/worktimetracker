import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // During development the backend runs separately; in production it serves the build itself.
    proxy: { '/api': 'http://127.0.0.1:3000' },
  },
});
