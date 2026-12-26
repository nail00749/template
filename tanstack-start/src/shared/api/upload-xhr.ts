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

export function uploadWithXhr<T>(options: XhrUploadOptions): Promise<T> {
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

  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('The upload was aborted.', 'AbortError'))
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

    const cleanupSignal = () => {
      if (signal) {
        signal.removeEventListener('abort', handleAbort)
      }
    }

    const handleAbort = () => {
      xhr.abort()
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
          resolve(undefined as T)
          return
        }
        if (responseType === 'blob' || responseType === 'arraybuffer') {
          resolve(xhr.response as T)
          return
        }
        if (responseType === 'text') {
          resolve(xhr.responseText as T)
          return
        }
        const parsed = tryParseJson(xhr.responseText)
        resolve(parseDates(parsed) as T)
        return
      }

      const errorData =
        responseType === 'blob' || responseType === 'arraybuffer'
          ? undefined
          : tryParseJson(xhr.responseText)

      reject(
        new ApiError({
          message: xhr.statusText || `Request failed with status ${xhr.status}`,
          status: xhr.status,
          data: errorData,
          headers: responseHeaders,
        }),
      )
    })

    xhr.addEventListener('error', () => {
      cleanupSignal()
      reject(
        new ApiError({
          message: 'Network error during file upload',
          isNetworkError: true,
        }),
      )
    })

    xhr.addEventListener('timeout', () => {
      cleanupSignal()
      reject(
        new ApiError({
          message: 'Upload request timed out',
          isNetworkError: true,
        }),
      )
    })

    xhr.addEventListener('abort', () => {
      cleanupSignal()
      reject(new DOMException('The upload was aborted.', 'AbortError'))
    })

    xhr.send(body as XMLHttpRequestBodyInit | null)
  })
}
