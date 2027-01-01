import { afterEach, describe, expect, it, vi } from 'vitest'
import { runEffect } from '@/shared/lib/effect'
import { isAbortError, isApiError } from './errors'
import { uploadWithXhrEffect } from './upload-xhr'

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

class MockXMLHttpRequest {
  static lastInstance: MockXMLHttpRequest | null = null

  method = ''
  url = ''
  withCredentials = false
  responseType: XMLHttpRequestResponseType = ''
  timeout = 0
  status = 0
  statusText = ''
  response: unknown = null
  responseText = ''
  requestHeaders = new Map<string, string>()
  responseHeadersRaw = ''
  aborted = false

  private listeners = new Map<string, Array<(event: unknown) => void>>()
  private uploadListeners = new Map<string, Array<(event: unknown) => void>>()

  upload = {
    addEventListener: (type: string, listener: (event: unknown) => void) => {
      const list = this.uploadListeners.get(type) ?? []
      list.push(listener)
      this.uploadListeners.set(type, list)
    },
  }

  constructor() {
    MockXMLHttpRequest.lastInstance = this
  }

  open(method: string, url: string) {
    this.method = method
    this.url = url
  }

  setRequestHeader(key: string, value: string) {
    this.requestHeaders.set(key.toLowerCase(), value)
  }

  addEventListener(type: string, listener: (event: unknown) => void) {
    const list = this.listeners.get(type) ?? []
    list.push(listener)
    this.listeners.set(type, list)
  }

  getAllResponseHeaders() {
    return this.responseHeadersRaw
  }

  send(_body?: unknown) {
    // Controlled by test helpers below.
  }

  abort() {
    this.aborted = true
    this.emit('abort', {})
  }

  emitUploadProgress(loaded: number, total: number) {
    for (const listener of this.uploadListeners.get('progress') ?? []) {
      listener({ lengthComputable: true, loaded, total })
    }
  }

  emitLoad(status: number, body: string, headers = 'content-type: application/json') {
    this.status = status
    this.statusText = status >= 400 ? 'Error' : 'OK'
    this.responseText = body
    this.responseHeadersRaw = headers
    this.emit('load', {})
  }

  private emit(type: string, event: unknown) {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event)
    }
  }
}

const originalXhr = globalThis.XMLHttpRequest

afterEach(() => {
  globalThis.XMLHttpRequest = originalXhr
  MockXMLHttpRequest.lastInstance = null
})

describe('uploadWithXhrEffect', () => {
  it('reports upload progress, skips FormData content-type, and parses ISO dates in JSON responses', async () => {
    globalThis.XMLHttpRequest = MockXMLHttpRequest as unknown as typeof XMLHttpRequest

    const formData = new FormData()
    formData.append('file', new File(['hello'], 'deck.pptx'))
    const onUploadProgress = vi.fn()

    const promise = runEffect(
      uploadWithXhrEffect<{ id: string; created_at: Date }>({
        url: 'https://api.example.test/api/v1/admin/templates',
        method: 'POST',
        body: formData,
        headers: new Headers({ 'Content-Type': 'multipart/form-data', 'X-Trace': '123' }),
        onUploadProgress,
      }),
    )

    const xhr = MockXMLHttpRequest.lastInstance
    expect(xhr).not.toBeNull()
    expect(xhr?.withCredentials).toBe(true)
    expect(xhr?.requestHeaders.has('content-type')).toBe(false)
    expect(xhr?.requestHeaders.get('x-trace')).toBe('123')

    xhr?.emitUploadProgress(50, 100)
    xhr?.emitUploadProgress(100, 100)
    xhr?.emitLoad(200, JSON.stringify({ id: 'tpl-9', created_at: '2026-12-26T10:00:00Z' }))

    const result = await promise
    expect(onUploadProgress).toHaveBeenNthCalledWith(1, { loaded: 50, total: 100, percent: 50 })
    expect(onUploadProgress).toHaveBeenNthCalledWith(2, { loaded: 100, total: 100, percent: 100 })
    expect(result.id).toBe('tpl-9')
    expect(result.created_at).toBeInstanceOf(Date)
  })

  it('normalizes non-2xx responses into ApiError with parsed payload', async () => {
    globalThis.XMLHttpRequest = MockXMLHttpRequest as unknown as typeof XMLHttpRequest

    const promise = runEffect(
      uploadWithXhrEffect({
        url: 'https://api.example.test/api/v1/admin/templates',
        method: 'POST',
        body: new FormData(),
      }),
    )

    MockXMLHttpRequest.lastInstance?.emitLoad(
      409,
      JSON.stringify({ detail: 'Template already exists' }),
    )

    try {
      await promise
      throw new Error('Expected uploadWithXhrEffect to reject')
    } catch (error) {
      expect(isApiError(error)).toBe(true)
      if (isApiError(error)) {
        expect(error.status).toBe(409)
        expect(error.data).toEqual({ detail: 'Template already exists' })
      }
    }
  })

  it('aborts in-flight XHR upload via AbortSignal', async () => {
    globalThis.XMLHttpRequest = MockXMLHttpRequest as unknown as typeof XMLHttpRequest

    const controller = new AbortController()
    const promise = runEffect(
      uploadWithXhrEffect({
        url: 'https://api.example.test/api/v1/admin/templates',
        method: 'POST',
        body: new FormData(),
        signal: controller.signal,
      }),
      { signal: controller.signal },
    )

    controller.abort()

    try {
      await promise
      throw new Error('Expected uploadWithXhrEffect to reject on abort')
    } catch (error) {
      expect(isAbortError(error)).toBe(true)
      expect(MockXMLHttpRequest.lastInstance?.aborted).toBe(true)
    }
  })
})
