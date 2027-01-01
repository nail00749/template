import { Data } from 'effect'

const ISO_DATE_REGEXP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/

function isIsoDateString(value: unknown): value is string {
  return typeof value === 'string' && ISO_DATE_REGEXP.test(value)
}

export function parseDates<T>(value: T): T {
  if (isIsoDateString(value)) {
    return new Date(value) as unknown as T
  }

  if (Array.isArray(value)) {
    return value.map(parseDates) as unknown as T
  }

  if (value !== null && typeof value === 'object') {
    const obj = { ...(value as Record<string, unknown>) }
    for (const key in obj) {
      obj[key] = parseDates(obj[key])
    }
    return obj as unknown as T
  }

  return value
}

export interface ApiErrorOptions<T = unknown> {
  message: string
  status?: number
  data?: T
  headers?: Headers
  response?: Response
  isNetworkError?: boolean
  cause?: unknown
}

export class ApiError<T = unknown> extends Data.TaggedError('ApiError')<{
  readonly message: string
  readonly status?: number | undefined
  readonly data?: T | undefined
  readonly headers?: Headers | undefined
  readonly response?: Response | undefined
  readonly isNetworkError: boolean
  readonly cause?: unknown
}> {
  constructor(options: ApiErrorOptions<T>) {
    super({
      message: options.message,
      status: options.status,
      data: options.data,
      headers: options.headers,
      response: options.response,
      isNetworkError: Boolean(options.isNetworkError),
      cause: options.cause,
    })
  }
}

export function isApiError<T = unknown>(error: unknown): error is ApiError<T> {
  return error instanceof ApiError
}

export function isAbortError(error: unknown): boolean {
  if (typeof DOMException !== 'undefined' && error instanceof DOMException) {
    return error.name === 'AbortError'
  }
  return error instanceof Error && error.name === 'AbortError'
}
