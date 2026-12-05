import { defineConfig } from 'vitest/config'

// The RLS suite talks to the live staging project. It is intentionally kept
// out of the default unit-test run so `npm test` still works with no keys.
export default defineConfig({
  test: {
    include: ['supabase/tests/**/*.test.ts'],
    environment: 'node',
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
})
