import { createIsomorphicFn } from '@tanstack/react-start'
import ky, { isHTTPError, isNetworkError, isTimeoutError } from 'ky'
import { env } from '@/shared/config/env'
import { ApiError, isAbortError, isApiError, parseDates } from './errors'
import { handleMockRequest } from './mock-handlers'
import { uploadWithXhr, type ApiResponseType, type UploadProgressEvent } from './upload-xhr'

export { ApiError, isAbortError, isApiError, parseDates }
export type { ApiResponseType, UploadProgressEvent }

export interface ApiRequestOptions {
  headers?: HeadersInit
  params?: Record<string, unknown>
  responseType?: ApiResponseType
  signal?: AbortSignal
  timeout?: number | false
  onUploadProgress?: (progress: UploadProgressEvent) => void
}

export interface ApiRequestConfig extends ApiRequestOptions {
  url: string
  method?: string
  data?: unknown
}

const getBaseURL = createIsomorphicFn()
  .client(() => env.VITE_API_BASE_URL ?? '')
  .server(() => env.SERVER_API_BASE_URL ?? env.VITE_API_BASE_URL ?? '')

function serializeParamValue(value: unknown): string | null {
  if (value instanceof Date) {
    return value.toISOString()
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  return null
}

function buildSearchParams(
  params: Record<string, unknown> | undefined,
): URLSearchParams | undefined {
  if (!params) {
    return undefined
  }
  const searchParams = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined) {
      continue
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        const serialized = serializeParamValue(item)
        if (serialized !== null) {
          searchParams.append(key, serialized)
        }
      }
    } else {
      const serialized = serializeParamValue(value)
      if (serialized !== null) {
        searchParams.append(key, serialized)
      }
    }
  }

  return Array.from(searchParams.keys()).length > 0 ? searchParams : undefined
}

function resolveRequestUrl(baseURL: string, path: string, searchParams?: URLSearchParams): string {
  let resolved = path
  if (!/^https?:\/\//i.test(path) && baseURL) {
    const cleanBase = baseURL.replace(/\/+$/, '')
    const cleanPath = path.replace(/^\/+/, '')
    resolved = `${cleanBase}/${cleanPath}`
  }

  if (!searchParams) {
    return resolved
  }

  const separator = resolved.includes('?') ? '&' : '?'
  return `${resolved}${separator}${searchParams.toString()}`
}

const getServerCookieHeader = createIsomorphicFn()
  .client(() => undefined)
  .server(async () => {
    const { getCookie } = await import('@tanstack/react-start/server')
    const cookieValue = getCookie(env.VITE_AUTH_HEADER)

    if (!cookieValue) {
      return undefined
    }

    return `${env.VITE_AUTH_HEADER}=${cookieValue}`
  })

const mergeCookieHeader = (existingCookieHeader: string | null, cookieHeader: string) => {
  if (!existingCookieHeader) {
    return cookieHeader
  }

  const hasAuthCookie = existingCookieHeader
    .split(';')
    .some((cookie) => cookie.trim().startsWith(`${env.VITE_AUTH_HEADER}=`))

  if (hasAuthCookie) {
    return existingCookieHeader
  }

  return `${existingCookieHeader}; ${cookieHeader}`
}

export const KY_INSTANCE = ky.create({
  credentials: 'include',
  retry: 0,
})

function isBodyInit(value: unknown): value is BodyInit {
  return (
    typeof value === 'string' ||
    value instanceof FormData ||
    value instanceof URLSearchParams ||
    value instanceof Blob ||
    value instanceof ArrayBuffer ||
    ArrayBuffer.isView(value)
  )
}

async function parseErrorBody(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? ''
  try {
    const text = await response.clone().text()
    if (!text) {
      return undefined
    }
    if (contentType.includes('application/json') || text.startsWith('{') || text.startsWith('[')) {
      return JSON.parse(text) as unknown
    }
    return text
  } catch {
    return undefined
  }
}

export const customInstance = async <T>(
  config: ApiRequestConfig,
  options?: ApiRequestOptions,
): Promise<T> => {
  const mockResult = await handleMockRequest<T>(config)
  if (mockResult.handled) {
    return mockResult.data
  }

  const mergedParams =
    config.params || options?.params ? { ...config.params, ...options?.params } : undefined
  const searchParams = buildSearchParams(mergedParams)
  const headers = new Headers(config.headers)

  if (options?.headers) {
    new Headers(options.headers).forEach((value, key) => {
      headers.set(key, value)
    })
  }

  const serverCookie = await getServerCookieHeader()
  if (serverCookie) {
    headers.set('cookie', mergeCookieHeader(headers.get('cookie'), serverCookie))
  }

  const method = (config.method ?? 'GET').toUpperCase()
  const responseType = options?.responseType ?? config.responseType ?? 'json'
  const signal = options?.signal ?? config.signal
  const timeout = options?.timeout ?? config.timeout
  const onUploadProgress = options?.onUploadProgress ?? config.onUploadProgress
  const data = config.data

  if (data instanceof FormData) {
    // Let the browser / runtime attach the multipart boundary automatically.
    headers.delete('content-type')
  }

  const fullUrl = resolveRequestUrl(getBaseURL(), config.url, searchParams)

  if (onUploadProgress && typeof XMLHttpRequest !== 'undefined') {
    let xhrBody: BodyInit | null = null
    if (data !== undefined && data !== null) {
      if (isBodyInit(data)) {
        xhrBody = data
      } else {
        xhrBody = JSON.stringify(data)
        if (!headers.has('content-type')) {
          headers.set('content-type', 'application/json')
        }
      }
    }

    return uploadWithXhr<T>({
      url: fullUrl,
      method,
      body: xhrBody,
      headers,
      responseType,
      timeout: typeof timeout === 'number' ? timeout : undefined,
      signal,
      onUploadProgress,
    })
  }

  try {
    const kyOptions: Parameters<typeof KY_INSTANCE>[1] = {
      method,
      headers,
      signal,
      timeout,
    }

    if (data !== undefined && data !== null) {
      if (isBodyInit(data)) {
        kyOptions.body = data
      } else {
        kyOptions.json = data
        headers.delete('content-type')
      }
    }

    const response = await KY_INSTANCE(fullUrl, kyOptions)

    if (response.status === 204) {
      return undefined as T
    }
    if (responseType === 'blob') {
      return (await response.blob()) as T
    }
    if (responseType === 'arraybuffer') {
      return (await response.arrayBuffer()) as T
    }
    if (responseType === 'text') {
      return (await response.text()) as T
    }

    const text = await response.text()
    if (!text) {
      return undefined as T
    }

    return parseDates(JSON.parse(text) as unknown) as T
  } catch (error) {
    if (isAbortError(error) || isApiError(error)) {
      throw error
    }

    if (isHTTPError(error)) {
      const errorData = await parseErrorBody(error.response)
      throw new ApiError({
        message: error.message,
        status: error.response.status,
        data: errorData,
        headers: error.response.headers,
        response: error.response,
        cause: error,
      })
    }

    if (isNetworkError(error) || isTimeoutError(error) || error instanceof TypeError) {
      throw new ApiError({
        message: error instanceof Error ? error.message : 'Network error',
        isNetworkError: true,
        cause: error,
      })
    }

    throw error
  }
}

export type ErrorType<T> = ApiError<T>

export type BodyType<T> = T
