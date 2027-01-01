import { intlayer } from 'vite-intlayer'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [intlayer()],
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    exclude: [
      ...configDefaults.exclude,
      'e2e/**',
      'scripts/braces-security.test.ts',
      'scripts/deepmerge-security.test.ts',
      'scripts/generate-api.test.ts',
    ],
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    server: { deps: { inline: [/intlayer/] } },
  },
})
