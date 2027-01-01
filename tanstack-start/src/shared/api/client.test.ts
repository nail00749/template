import { Effect } from 'effect'
import { HttpClient, HttpClientResponse } from 'effect/http'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { runEffect } from '@/shared/lib/effect'
import { customInstance } from './client'
import { configureApiHttpClient } from './effect-client'
import { isAbortError, isApiError } from './errors'
import { mergeCookieHeader, normalizeHttpErrorToApiError } from './http-utils'

vi.mock('@/shared/config/env', () => ({
  env: {
    SERVER_URL: 'http://localhost:3000',
    SERVER_API_BASE_URL: undefined,
    NODE_EXTRA_CA_CERTS: undefined,
    VITE_APP_TITLE: undefined,
    VITE_API_BASE_URL: 'https://api.example.test',
    VITE_AUTH_HEADER: 'session',
    VITE_RECORD_LOCK_WS_URL: undefined,
    NODE_ENV: 'development',
  },
}))

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
  vi.restoreAllMocks()
})

describe('customInstance', () => {
  it('throws ApiError with isNetworkError=true when request times out', async () => {
    globalThis.fetch = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('The operation was aborted.', 'AbortError'))
          })
        }),
    ) as unknown as typeof fetch

    try {
      await customInstance({ url: '/api/v1/slow', method: 'GET', timeout: 25 })
      throw new Error('Expected timeout error')
    } catch (error) {
      expect(isApiError(error)).toBe(true)
      if (isApiError(error)) {
        expect(error.isNetworkError).toBe(true)
        expect(error.message).toMatch(/timed out/i)
      }
    }
  })

  it('throws AbortError when request is aborted via AbortSignal', async () => {
    const controller = new AbortController()
    globalThis.fetch = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('The operation was aborted.', 'AbortError'))
          })
        }),
    ) as unknown as typeof fetch

    const promise = customInstance({
      url: '/api/v1/abortable',
      method: 'GET',
      signal: controller.signal,
    })

    controller.abort()

    try {
      await promise
      throw new Error('Expected AbortError')
    } catch (error) {
      expect(isAbortError(error)).toBe(true)
    }
  })

  it.each([
    {
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ detail: 'Unauthorized' }),
      expectedData: { detail: 'Unauthorized' },
      extraHeaders: { 'www-authenticate': 'Bearer' } as Record<string, string>,
    },
    {
      status: 429,
      contentType: 'application/json',
      body: JSON.stringify({ detail: 'Rate limit exceeded' }),
      expectedData: { detail: 'Rate limit exceeded' },
      extraHeaders: { 'retry-after': '12' } as Record<string, string>,
    },
    {
      status: 503,
      contentType: 'text/plain',
      body: 'Service Unavailable',
      expectedData: 'Service Unavailable',
      extraHeaders: { 'x-request-id': 'req-503' } as Record<string, string>,
    },
  ])(
    'normalizes HTTP $status responses into ApiError with headers and body',
    async ({ status, contentType, body, expectedData, extraHeaders }) => {
      globalThis.fetch = vi.fn(async () => {
        return new Response(body, {
          status,
          headers: {
            'content-type': contentType,
            ...extraHeaders,
          },
        })
      }) as unknown as typeof fetch

      try {
        await customInstance({ url: '/api/v1/admin/templates', method: 'GET' })
        throw new Error(`Expected ${status} ApiError`)
      } catch (error) {
        expect(isApiError(error)).toBe(true)
        if (isApiError(error)) {
          expect(error.status).toBe(status)
          expect(error.data).toEqual(expectedData)
          for (const [headerName, headerValue] of Object.entries(extraHeaders)) {
            expect(error.headers?.get(headerName)).toBe(headerValue)
          }
        }
      }
    },
  )

  it('sends JSON and FormData bodies properly and parses ISO dates in JSON responses', async () => {
    const capturedRequests: Array<{
      url: string
      method: string | undefined
      contentType: string | null
      body: unknown
    }> = []

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = input instanceof Request ? input : new Request(input, init)
      capturedRequests.push({
        url: request.url,
        method: request.method,
        contentType: request.headers.get('content-type'),
        body: init?.body,
      })
      return new Response(JSON.stringify({ ok: true, created_at: '2026-04-01T12:00:00Z' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }) as unknown as typeof fetch

    const jsonResult = await customInstance<{ ok: boolean; created_at: Date }>({
      url: '/api/v1/admin/templates',
      method: 'POST',
      data: { name: 'Board Deck' },
    })

    expect(jsonResult.ok).toBe(true)
    expect(jsonResult.created_at).toBeInstanceOf(Date)
    expect(capturedRequests[0]?.url).toBe('https://api.example.test/api/v1/admin/templates')
    expect(capturedRequests[0]?.contentType).toContain('application/json')

    const formData = new FormData()
    formData.append('name', 'Uploaded Deck')
    formData.append('file', new File(['pptx-bytes'], 'deck.pptx'))

    await customInstance({
      url: '/api/v1/admin/templates',
      method: 'POST',
      headers: { 'Content-Type': 'multipart/form-data' },
      data: formData,
    })

    expect(capturedRequests[1]?.method).toBe('POST')
    // Multipart boundary must not be pinned to bare 'multipart/form-data'.
    expect(capturedRequests[1]?.contentType).not.toBe('multipart/form-data')
  })

  it('merges SSR auth cookies without duplicating an existing auth cookie', () => {
    expect(mergeCookieHeader(null, 'session=abc')).toBe('session=abc')
    expect(mergeCookieHeader('theme=dark', 'session=abc')).toBe('theme=dark; session=abc')
    expect(mergeCookieHeader('theme=dark; session=existing', 'session=abc')).toBe(
      'theme=dark; session=existing',
    )
  })
})

describe('runEffect + configureApiHttpClient error normalization', () => {
  it('normalizes 401 HttpClientError from configureApiHttpClient into ApiError with status 401', async () => {
    globalThis.fetch = vi.fn(async () => {
      return new Response(JSON.stringify({ detail: 'Unauthorized' }), {
        status: 401,
        headers: {
          'content-type': 'application/json',
          'x-auth-reason': 'expired',
        },
      })
    }) as unknown as typeof fetch

    const effect = Effect.gen(function* () {
      const baseClient = yield* HttpClient.HttpClient
      const apiClient = configureApiHttpClient(baseClient, {
        baseURL: 'https://api.example.test',
      })
      const response = yield* apiClient.get('/api/v1/auth/me')
      return yield* HttpClientResponse.filterStatusOk(response)
    })

    try {
      await runEffect(effect)
      throw new Error('Expected 401 ApiError')
    } catch (error) {
      expect(isApiError(error)).toBe(true)
      if (isApiError(error)) {
        expect(error.status).toBe(401)
        expect(error.data).toEqual({ detail: 'Unauthorized' })
        expect(error.headers?.get('x-auth-reason')).toBe('expired')
      }
    }
  })

  it('normalizes generated @effect/openapi-generator client errors into ApiError', async () => {
    const generatedError = {
      _tag: 'ErrorDetail',
      cause: { detail: 'Session expired' },
      response: {
        status: 401,
        headers: {
          'content-type': 'application/json',
          'x-trace-id': 'trace-401',
        },
      },
    }

    const normalized = await normalizeHttpErrorToApiError(generatedError)
    expect(isApiError(normalized)).toBe(true)
    if (isApiError(normalized)) {
      expect(normalized.status).toBe(401)
      expect(normalized.data).toEqual({ detail: 'Session expired' })
      expect(normalized.headers?.get('x-trace-id')).toBe('trace-401')
    }
  })
})
