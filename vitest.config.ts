import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./web/src', import.meta.url)),
    },
  },
  test: {
    include: ['shared/src/**/*.test.ts', 'web/src/**/*.test.ts'],
    environment: 'node',
  },
})
