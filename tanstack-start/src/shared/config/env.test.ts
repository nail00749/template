import { afterEach, describe, expect, it, vi } from 'vitest'

const originalProcess = globalThis.process
const originalWindow = globalThis.window

function withGlobals<T>(
  overrides: {
    process?: NodeJS.Process | undefined
    window?: (Window & typeof globalThis) | undefined
  },
  run: () => Promise<T>,
): Promise<T> {
  if ('process' in overrides) {
    Object.defineProperty(globalThis, 'process', {
      value: overrides.process,
      configurable: true,
      writable: true,
    })
  }
  if ('window' in overrides) {
    Object.defineProperty(globalThis, 'window', {
      value: overrides.window,
      configurable: true,
      writable: true,
    })
  }
  return run().finally(() => {
    Object.defineProperty(globalThis, 'process', {
      value: originalProcess,
      configurable: true,
      writable: true,
    })
    Object.defineProperty(globalThis, 'window', {
      value: originalWindow,
      configurable: true,
      writable: true,
    })
  })
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('env', () => {
  it('initializes in client environment without global process using import.meta.env.PROD', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.test')
    vi.resetModules()
    const { loadEnv } = await import('./env')

    const clientProd = await withGlobals({ process: undefined }, async () =>
      loadEnv({
        isServer: false,
        metaEnv: {
          VITE_API_BASE_URL: 'https://api.example.test',
          VITE_AUTH_HEADER: '',
          PROD: true,
          DEV: false,
          MODE: 'production',
        },
      }),
    )

    expect(clientProd.VITE_API_BASE_URL).toBe('https://api.example.test')
    expect(clientProd.VITE_AUTH_HEADER).toBe('session')
    expect(clientProd.NODE_ENV).toBe('production')
    expect(clientProd.SERVER_URL).toBeUndefined()
  })

  it('defaults to development on client when import.meta.env.PROD is false without process', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.test')
    vi.resetModules()
    const { loadEnv } = await import('./env')

    const clientDev = await withGlobals({ process: undefined }, async () =>
      loadEnv({
        isServer: false,
        metaEnv: {
          VITE_API_BASE_URL: 'https://api.example.test',
          PROD: false,
          DEV: true,
          MODE: 'development',
        },
      }),
    )

    expect(clientDev.NODE_ENV).toBe('development')
  })

  it('initializes on server with SERVER_URL and production NODE_ENV', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.test')
    vi.stubEnv('SERVER_URL', 'http://localhost:3000')
    vi.stubEnv('SERVER_API_BASE_URL', 'http://127.0.0.1:4174')
    vi.stubEnv('NODE_ENV', 'production')

    vi.resetModules()
    const { env } = await withGlobals({ window: undefined }, () => import('./env'))

    expect(env.SERVER_URL).toBe('http://localhost:3000')
    expect(env.SERVER_API_BASE_URL).toBe('http://127.0.0.1:4174')
    expect(env.NODE_ENV).toBe('production')
  })

  it('normalizes NODE_ENV=test to development on server', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.test')
    vi.stubEnv('SERVER_URL', 'http://localhost:3000')
    vi.stubEnv('NODE_ENV', 'test')

    vi.resetModules()
    const { env } = await withGlobals({ window: undefined }, () => import('./env'))

    expect(env.NODE_ENV).toBe('development')
  })
})
