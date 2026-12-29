/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served from https://<user>.github.io/simulations/
export default defineConfig({
  base: '/simulations/',
  plugins: [react()],
  // Only the app's own page: mock-ups, prototypes and side-by-side checkouts also hold .html files.
  optimizeDeps: { entries: ['index.html'] },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
  },
});
