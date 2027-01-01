import { Effect } from 'effect'
import { HttpClientError, type HttpClientResponse } from 'effect/http'
import { ApiError, isAbortError, isApiError } from './errors'

export function toWebHeaders(headers: HttpClientResponse.HttpClientResponse['headers']): Headers {
  const result = new Headers()
  for (const [key, value] of Object.entries(headers)) {
    result.set(key, value)
  }
  return result
}

export function parseErrorText(text: string, contentType: string): unknown {
  if (!text) {
    return undefined
  }
  try {
    if (contentType.includes('application/json') || text.startsWith('{') || text.startsWith('[')) {
      return JSON.parse(text) as unknown
    }
    return text
  } catch {
    return undefined
  }
}

export function mapHttpClientError(error: HttpClientError.HttpClientError): ApiError {
  const cause = error.reason && 'cause' in error.reason ? error.reason.cause : error
  const isNetwork = error.reason._tag === 'TransportError'
  return new ApiError({
    message: error.message || 'Network error',
    isNetworkError: isNetwork,
    cause,
  })
}

interface HttpClientResponseLike {
  readonly status: number
  readonly headers: HttpClientResponse.HttpClientResponse['headers']
  readonly text?: Effect.Effect<string, unknown>
}

function isHttpClientResponseLike(value: unknown): value is HttpClientResponseLike {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    typeof value.status === 'number' &&
    'headers' in value &&
    typeof value.headers === 'object' &&
    value.headers !== null
  )
}

async function readResponseErrorData(
  response: HttpClientResponseLike,
  headers: Headers,
): Promise<unknown> {
  if (!response.text || !Effect.isEffect(response.text)) {
    return undefined
  }
  const text = await Effect.runPromise(response.text.pipe(Effect.catch(() => Effect.succeed(''))))
  return parseErrorText(text, headers.get('content-type') ?? '')
}

export async function normalizeHttpErrorToApiError(error: unknown): Promise<unknown> {
  if (isApiError(error) || isAbortError(error)) {
    return error
  }

  if (HttpClientError.isHttpClientError(error)) {
    const response = error.response
    if (response) {
      const responseHeaders = toWebHeaders(response.headers)
      const data = await readResponseErrorData(response, responseHeaders)
      return new ApiError({
        message: error.message || `Request failed with status ${response.status}`,
        status: response.status,
        data,
        headers: responseHeaders,
        cause: error,
      })
    }
    return mapHttpClientError(error)
  }

  if (
    typeof error === 'object' &&
    error !== null &&
    'response' in error &&
    isHttpClientResponseLike(error.response)
  ) {
    const response = error.response
    const responseHeaders = toWebHeaders(response.headers)
    const data =
      'cause' in error && error.cause !== undefined
        ? error.cause
        : await readResponseErrorData(response, responseHeaders)
    const message =
      error instanceof Error && error.message
        ? error.message
        : `Request failed with status ${response.status}`
    return new ApiError({
      message,
      status: response.status,
      data,
      headers: responseHeaders,
      cause: error,
    })
  }

  return error
}
