import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Component and interaction tests (React Testing Library in jsdom).
// The older logic tests in tests/*.test.ts keep running with `npm test` (node:test).
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    // Reuse the jsdom setup across worker files while keeping each file isolated.
    pool: 'vmThreads',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    maxWorkers: 2,
    testTimeout: 15_000,
    css: false,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/**/*.stories.{ts,tsx}', 'src/test/**'],
      reporter: ['text-summary', 'html'],
    },
  },
});
