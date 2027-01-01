import { Effect } from 'effect'
import { ApiError, parseDates } from './errors'

export interface UploadProgressEvent {
  loaded: number
  total: number
  percent: number
}

export type ApiResponseType = 'json' | 'blob' | 'arraybuffer' | 'text'

export interface XhrUploadOptions {
  url: string
  method: string
  body?: BodyInit | null
  headers?: Headers
  responseType?: ApiResponseType
  timeout?: number
  signal?: AbortSignal
  onUploadProgress?: (progress: UploadProgressEvent) => void
}

function parseRawResponseHeaders(rawHeaders: string): Headers {
  const headers = new Headers()
  for (const line of rawHeaders.trim().split(/[\r\n]+/)) {
    const separatorIndex = line.indexOf(':')
    if (separatorIndex <= 0) {
      continue
    }
    const name = line.slice(0, separatorIndex).trim()
    const value = line.slice(separatorIndex + 1).trim()
    if (name) {
      headers.append(name, value)
    }
  }
  return headers
}

function tryParseJson(text: string): unknown {
  if (!text) {
    return undefined
  }
  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

export function uploadWithXhrEffect<T>(
  options: XhrUploadOptions,
): Effect.Effect<T, ApiError | DOMException> {
  const {
    url,
    method,
    body = null,
    headers,
    responseType = 'json',
    timeout,
    signal,
    onUploadProgress,
  } = options

  return Effect.callback<T, ApiError | DOMException>((resume, fiberSignal) => {
    if (signal?.aborted || fiberSignal.aborted) {
      resume(Effect.fail(new DOMException('The upload was aborted.', 'AbortError')))
      return
    }

    const xhr = new XMLHttpRequest()
    xhr.open(method.toUpperCase(), url, true)
    xhr.withCredentials = true

    if (responseType === 'blob') {
      xhr.responseType = 'blob'
    } else if (responseType === 'arraybuffer') {
      xhr.responseType = 'arraybuffer'
    } else {
      xhr.responseType = 'text'
    }

    if (typeof timeout === 'number' && timeout > 0) {
      xhr.timeout = timeout
    }

    if (headers) {
      headers.forEach((value, key) => {
        // Browser must generate the multipart boundary automatically for FormData.
        if (body instanceof FormData && key.toLowerCase() === 'content-type') {
          return
        }
        xhr.setRequestHeader(key, value)
      })
    }

    const handleAbort = () => {
      xhr.abort()
    }

    const cleanupSignal = () => {
      if (signal) {
        signal.removeEventListener('abort', handleAbort)
      }
    }

    if (signal) {
      signal.addEventListener('abort', handleAbort, { once: true })
    }

    if (onUploadProgress) {
      xhr.upload.addEventListener('progress', (event) => {
        const total = event.lengthComputable ? event.total : 0
        const percent =
          event.lengthComputable && total > 0
            ? Math.min(100, Math.max(0, Math.round((event.loaded / total) * 100)))
            : 0
        onUploadProgress({
          loaded: event.loaded,
          total,
          percent,
        })
      })
    }

    xhr.addEventListener('load', () => {
      cleanupSignal()
      const responseHeaders = parseRawResponseHeaders(xhr.getAllResponseHeaders())

      if (xhr.status >= 200 && xhr.status < 300) {
        if (xhr.status === 204) {
          resume(Effect.succeed(undefined as T))
          return
        }
        if (responseType === 'blob' || responseType === 'arraybuffer') {
          resume(Effect.succeed(xhr.response as T))
          return
        }
        if (responseType === 'text') {
          resume(Effect.succeed(xhr.responseText as T))
          return
        }
        const parsed = tryParseJson(xhr.responseText)
        resume(Effect.succeed(parseDates(parsed) as T))
        return
      }

      const errorData =
        responseType === 'blob' || responseType === 'arraybuffer'
          ? undefined
          : tryParseJson(xhr.responseText)

      resume(
        Effect.fail(
          new ApiError({
            message: xhr.statusText || `Request failed with status ${xhr.status}`,
            status: xhr.status,
            data: errorData,
            headers: responseHeaders,
          }),
        ),
      )
    })

    xhr.addEventListener('error', () => {
      cleanupSignal()
      resume(
        Effect.fail(
          new ApiError({
            message: 'Network error during file upload',
            isNetworkError: true,
          }),
        ),
      )
    })

    xhr.addEventListener('timeout', () => {
      cleanupSignal()
      resume(
        Effect.fail(
          new ApiError({
            message: 'Upload request timed out',
            isNetworkError: true,
          }),
        ),
      )
    })

    xhr.addEventListener('abort', () => {
      cleanupSignal()
      resume(Effect.fail(new DOMException('The upload was aborted.', 'AbortError')))
    })

    xhr.send(body as XMLHttpRequestBodyInit | null)

    return Effect.sync(() => {
      cleanupSignal()
      xhr.abort()
    })
  })
}
