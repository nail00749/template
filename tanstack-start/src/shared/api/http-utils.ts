import { createIsomorphicFn } from '@tanstack/react-start'
import { Duration, Effect, Option } from 'effect'
import {
  HttpClient,
  HttpClientRequest,
  type HttpClientResponse,
  type HttpMethod,
} from 'effect/http'
import { env } from '@/shared/config/env'
import { ApiError, parseDates } from './errors'
import { mapHttpClientError, parseErrorText, toWebHeaders } from './http-errors'
import { applyRequestBody, buildSearchParams, isBodyInit, resolveRequestUrl } from './http-request'
import { uploadWithXhrEffect, type ApiResponseType, type UploadProgressEvent } from './upload-xhr'

export {
  mapHttpClientError,
  normalizeHttpErrorToApiError,
  parseErrorText,
  toWebHeaders,
} from './http-errors'

export const DEFAULT_REQUEST_TIMEOUT_MS = 10_000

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

export const getBaseURL = createIsomorphicFn()
  .client(() => env.VITE_API_BASE_URL ?? '')
  .server(() => env.SERVER_API_BASE_URL ?? env.VITE_API_BASE_URL ?? '')

export const getServerCookieHeader = createIsomorphicFn()
  .client(() => undefined)
  .server(async () => {
    try {
      const { getCookie } = await import('@tanstack/react-start/server')
      const cookieValue = getCookie(env.VITE_AUTH_HEADER)

      if (!cookieValue) {
        return undefined
      }

      return `${env.VITE_AUTH_HEADER}=${cookieValue}`
    } catch {
      return undefined
    }
  })

export function mergeCookieHeader(
  existingCookieHeader: string | null | undefined,
  cookieHeader: string,
): string {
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

export function executeApiRequest<T>(
  config: ApiRequestConfig,
  options?: ApiRequestOptions,
): Effect.Effect<T, ApiError | DOMException, HttpClient.HttpClient> {
  return Effect.gen(function* () {
    const mergedParams =
      config.params || options?.params ? { ...config.params, ...options?.params } : undefined
    const searchParams = buildSearchParams(mergedParams)
    const headers = new Headers(config.headers)

    if (options?.headers) {
      new Headers(options.headers).forEach((value, key) => {
        headers.set(key, value)
      })
    }

    const serverCookie = yield* Effect.promise(() => Promise.resolve(getServerCookieHeader()))
    if (serverCookie) {
      headers.set('cookie', mergeCookieHeader(headers.get('cookie'), serverCookie))
    }

    const method = (config.method ?? 'GET').toUpperCase()
    const responseType = options?.responseType ?? config.responseType ?? 'json'
    const signal = options?.signal ?? config.signal
    const timeout = options?.timeout ?? config.timeout ?? DEFAULT_REQUEST_TIMEOUT_MS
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

      return yield* uploadWithXhrEffect<T>({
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

    let request = HttpClientRequest.make(method as HttpMethod.HttpMethod)(fullUrl)

    const headerEntries: Record<string, string> = {}
    headers.forEach((value, key) => {
      headerEntries[key] = value
    })
    request = HttpClientRequest.setHeaders(request, headerEntries)
    request = yield* applyRequestBody(request, data, headers)

    const client = yield* HttpClient.HttpClient
    const executeEffect = client.execute(request).pipe(Effect.mapError(mapHttpClientError))

    let response: HttpClientResponse.HttpClientResponse
    if (typeof timeout === 'number' && timeout > 0) {
      const maybeResponse = yield* executeEffect.pipe(
        Effect.timeoutOption(Duration.millis(timeout)),
      )
      if (Option.isNone(maybeResponse)) {
        return yield* new ApiError({
          message: 'Request timed out',
          isNetworkError: true,
        })
      }
      response = maybeResponse.value
    } else {
      response = yield* executeEffect
    }

    if (response.status < 200 || response.status >= 300) {
      const responseHeaders = toWebHeaders(response.headers)
      const text = yield* response.text.pipe(Effect.catch(() => Effect.succeed('')))
      const errorData = parseErrorText(text, responseHeaders.get('content-type') ?? '')
      return yield* new ApiError({
        message: `Request failed with status ${response.status}`,
        status: response.status,
        data: errorData,
        headers: responseHeaders,
      })
    }

    if (response.status === 204) {
      return undefined as T
    }
    if (responseType === 'blob') {
      const buffer = yield* response.arrayBuffer.pipe(Effect.mapError(mapHttpClientError))
      return new Blob([buffer], {
        type: response.headers['content-type'] ?? '',
      }) as T
    }
    if (responseType === 'arraybuffer') {
      return (yield* response.arrayBuffer.pipe(Effect.mapError(mapHttpClientError))) as T
    }
    if (responseType === 'text') {
      return (yield* response.text.pipe(Effect.mapError(mapHttpClientError))) as T
    }

    const text = yield* response.text.pipe(Effect.mapError(mapHttpClientError))
    if (!text) {
      return undefined as T
    }

    return parseDates(JSON.parse(text) as unknown) as T
  })
}
