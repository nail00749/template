import { defineConfig, devices } from '@playwright/test'

const PORT = Number(process.env.E2E_PORT ?? 4173)
const BASE_URL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`
const API_PORT = Number(process.env.E2E_API_PORT ?? 4174)
const API_URL = process.env.E2E_API_URL ?? `http://localhost:${API_PORT}`
const BROWSER_CHANNEL = process.env.E2E_BROWSER_CHANNEL

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    ...(BROWSER_CHANNEL ? { channel: BROWSER_CHANNEL } : {}),
  },
  projects: [
    {
      name: 'desktop-chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'] },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : [
        {
          command: `E2E_API_PORT=${API_PORT} bun e2e/mock-server.ts`,
          url: `${API_URL}/health`,
          reuseExistingServer: !process.env.CI,
          timeout: 30_000,
        },
        {
          command: `SERVER_URL=${BASE_URL} SERVER_API_BASE_URL=${API_URL} VITE_API_BASE_URL=${API_URL} NODE_ENV=development bunx vite dev --port ${PORT} --strictPort`,
          url: BASE_URL,
          reuseExistingServer: !process.env.CI,
          timeout: 30_000,
        },
      ],
})
