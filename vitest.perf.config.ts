import { defineConfig } from 'vitest/config';

// Timing budgets: one file at a time, nothing else running.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/perf/**/*.test.ts'],
    fileParallelism: false,
  },
});
