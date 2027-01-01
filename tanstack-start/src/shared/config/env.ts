import { Schema } from 'effect'

export interface AppEnv {
  readonly SERVER_URL: string
  readonly SERVER_API_BASE_URL: string | undefined
  readonly NODE_EXTRA_CA_CERTS: string | undefined
  readonly VITE_APP_TITLE: string | undefined
  readonly VITE_API_BASE_URL: string
  readonly VITE_AUTH_HEADER: string
  readonly VITE_RECORD_LOCK_WS_URL: string | undefined
  readonly NODE_ENV: 'development' | 'production'
}

export interface LoadEnvRuntime {
  readonly isServer?: boolean
  readonly processEnv?: Record<string, string | undefined>
  readonly metaEnv?: Record<string, unknown>
}

const UrlString = Schema.String.pipe(
  Schema.check(
    Schema.makeFilter((value) => {
      try {
        new URL(value)
        return true
      } catch {
        return 'Invalid URL'
      }
    }),
  ),
)

const ClientEnvSchema = Schema.Struct({
  VITE_APP_TITLE: Schema.optional(Schema.NonEmptyString),
  VITE_API_BASE_URL: UrlString,
  VITE_AUTH_HEADER: Schema.optional(Schema.String),
  VITE_RECORD_LOCK_WS_URL: Schema.optional(UrlString),
})

const ServerEnvSchema = Schema.Struct({
  SERVER_URL: Schema.String,
  SERVER_API_BASE_URL: Schema.optional(Schema.String),
  NODE_EXTRA_CA_CERTS: Schema.optional(Schema.String),
})

const SharedEnvSchema = Schema.Struct({
  NODE_ENV: Schema.Literals(['development', 'production']),
})

function normalizeRuntimeEnv(raw: Record<string, unknown>): Record<string, unknown> {
  const normalized: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(raw)) {
    // Match emptyStringAsUndefined behavior so empty .env entries fall back to defaults/undefined.
    normalized[key] = value === '' ? undefined : value
  }
  return normalized
}

function resolveNodeEnv(
  isServer: boolean,
  processEnv: Record<string, string | undefined> | undefined,
  metaEnv: Record<string, unknown>,
): unknown {
  if (!isServer) {
    return metaEnv.PROD ? 'production' : 'development'
  }

  const rawNodeEnv = processEnv && processEnv.NODE_ENV !== '' ? processEnv.NODE_ENV : undefined

  if (rawNodeEnv === undefined) {
    return metaEnv.PROD ? 'production' : 'development'
  }

  if (rawNodeEnv === 'test') {
    return 'development'
  }

  return rawNodeEnv
}

export function loadEnv(runtime?: LoadEnvRuntime): AppEnv {
  const isServer = runtime?.isServer ?? typeof window === 'undefined'
  const processEnv =
    runtime && 'processEnv' in runtime
      ? runtime.processEnv
      : typeof process !== 'undefined'
        ? process.env
        : undefined
  const metaEnv: Record<string, unknown> = runtime?.metaEnv ?? import.meta.env

  const rawEnv = normalizeRuntimeEnv({
    ...(processEnv
      ? {
          SERVER_URL: processEnv.SERVER_URL,
          SERVER_API_BASE_URL: processEnv.SERVER_API_BASE_URL,
          NODE_EXTRA_CA_CERTS: processEnv.NODE_EXTRA_CA_CERTS,
        }
      : {}),
    ...metaEnv,
    NODE_ENV: resolveNodeEnv(isServer, processEnv, metaEnv),
  })

  const client = Schema.decodeUnknownSync(ClientEnvSchema)(rawEnv)
  const shared = Schema.decodeUnknownSync(SharedEnvSchema)(rawEnv)

  if (isServer) {
    const server = Schema.decodeUnknownSync(ServerEnvSchema)(rawEnv)
    return {
      SERVER_URL: server.SERVER_URL,
      SERVER_API_BASE_URL: server.SERVER_API_BASE_URL,
      NODE_EXTRA_CA_CERTS: server.NODE_EXTRA_CA_CERTS,
      VITE_APP_TITLE: client.VITE_APP_TITLE,
      VITE_API_BASE_URL: client.VITE_API_BASE_URL,
      VITE_AUTH_HEADER: client.VITE_AUTH_HEADER ?? 'session',
      VITE_RECORD_LOCK_WS_URL: client.VITE_RECORD_LOCK_WS_URL,
      NODE_ENV: shared.NODE_ENV,
    }
  }

  return {
    SERVER_URL: undefined as unknown as string,
    SERVER_API_BASE_URL: undefined,
    NODE_EXTRA_CA_CERTS: undefined,
    VITE_APP_TITLE: client.VITE_APP_TITLE,
    VITE_API_BASE_URL: client.VITE_API_BASE_URL,
    VITE_AUTH_HEADER: client.VITE_AUTH_HEADER ?? 'session',
    VITE_RECORD_LOCK_WS_URL: client.VITE_RECORD_LOCK_WS_URL,
    NODE_ENV: shared.NODE_ENV,
  }
}

export const env: AppEnv = loadEnv()
