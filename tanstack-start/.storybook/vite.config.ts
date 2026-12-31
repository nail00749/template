import { URL, fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import viteReact from '@vitejs/plugin-react'
import { intlayer } from 'vite-intlayer'
import { defineConfig } from 'vite'

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      '@tanstack/react-start/server': fileURLToPath(
        new URL('./tanstack-start-shim.ts', import.meta.url),
      ),
      '@tanstack/react-start': fileURLToPath(new URL('./tanstack-start-shim.ts', import.meta.url)),
      '@': fileURLToPath(new URL('../src', import.meta.url)),
    },
  },
  optimizeDeps: {
    exclude: [
      '@tanstack/react-start',
      '@tanstack/react-start/server',
      '@tanstack/start-server-core',
    ],
  },
  plugins: [tailwindcss(), intlayer(), viteReact()],
})
