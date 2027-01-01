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
    // Only there to stop a test that hangs. GitHub's machine, which runs them before each release, takes about three times as long as a cloud session.
    testTimeout: 60_000,
    // Tests that time something run after all others, one at a time.
    projects: [
      { extends: true, test: { name: 'all', include: ['tests/**/*.test.{ts,tsx}'], exclude: ['tests/alone/**'], sequence: { groupOrder: 0 } } },
      { extends: true, test: { name: 'alone', include: ['tests/alone/**/*.test.ts'], fileParallelism: false, sequence: { groupOrder: 1 } } },
    ],
  },
});
