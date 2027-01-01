import { Effect } from 'effect'
import { HttpClientRequest } from 'effect/http'

function serializeParamValue(value: unknown): string | null {
  if (value instanceof Date) {
    return value.toISOString()
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  return null
}

export function buildSearchParams(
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

export function resolveRequestUrl(
  baseURL: string,
  path: string,
  searchParams?: URLSearchParams,
): string {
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

export function isBodyInit(value: unknown): value is BodyInit {
  return (
    typeof value === 'string' ||
    value instanceof FormData ||
    value instanceof URLSearchParams ||
    value instanceof Blob ||
    value instanceof ArrayBuffer ||
    ArrayBuffer.isView(value)
  )
}

export function applyRequestBody(
  request: HttpClientRequest.HttpClientRequest,
  data: unknown,
  headers: Headers,
): Effect.Effect<HttpClientRequest.HttpClientRequest> {
  return Effect.gen(function* () {
    if (data === undefined || data === null) {
      return request
    }
    if (data instanceof FormData) {
      return HttpClientRequest.bodyFormData(request, data)
    }
    if (data instanceof URLSearchParams) {
      return HttpClientRequest.bodyUrlParams(request, data)
    }
    if (typeof data === 'string') {
      return HttpClientRequest.bodyText(request, data, headers.get('content-type') ?? undefined)
    }
    if (data instanceof Blob) {
      const buffer = yield* Effect.promise(() => data.arrayBuffer())
      return HttpClientRequest.bodyUint8Array(
        request,
        new Uint8Array(buffer),
        data.type || headers.get('content-type') || undefined,
      )
    }
    if (data instanceof ArrayBuffer) {
      return HttpClientRequest.bodyUint8Array(
        request,
        new Uint8Array(data),
        headers.get('content-type') ?? undefined,
      )
    }
    if (ArrayBuffer.isView(data)) {
      return HttpClientRequest.bodyUint8Array(
        request,
        new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
        headers.get('content-type') ?? undefined,
      )
    }
    const withoutContentType = HttpClientRequest.removeHeader(request, 'content-type')
    return HttpClientRequest.bodyJsonUnsafe(withoutContentType, data)
  })
}
