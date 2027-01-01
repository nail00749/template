import { Effect, Layer } from 'effect'
import { FetchHttpClient, HttpClient, HttpClientRequest } from 'effect/http'
import { getBaseURL, getServerCookieHeader, mergeCookieHeader } from './http-utils'

export interface ApiHttpClientOptions {
  readonly baseURL?: string
}

/**
 * Decorates an Effect `HttpClient` with the project's base URL and SSR auth
 * cookie forwarding so it can be passed directly into an
 * `@effect/openapi-generator` `make(client)` factory.
 */
export function configureApiHttpClient(
  client: HttpClient.HttpClient,
  options?: ApiHttpClientOptions,
): HttpClient.HttpClient {
  return client.pipe(
    HttpClient.mapRequest((request) => {
      const baseURL = (options?.baseURL ?? getBaseURL()).replace(/\/+$/, '')
      if (!baseURL || /^https?:\/\//i.test(request.url)) {
        return request
      }

      return HttpClientRequest.prependUrl(request, baseURL)
    }),
    HttpClient.mapRequestEffect((request) =>
      Effect.gen(function* () {
        const serverCookie = yield* Effect.promise(() => Promise.resolve(getServerCookieHeader()))
        if (!serverCookie) {
          return request
        }

        const merged = mergeCookieHeader(request.headers['cookie'], serverCookie)
        return HttpClientRequest.setHeader(request, 'cookie', merged)
      }),
    ),
  )
}

/**
 * Effect that resolves the configured `HttpClient` from the active runtime
 * (such as `AppRuntime` inside `effectQueryFn` / `effectMutationFn`).
 */
export const apiHttpClient: Effect.Effect<HttpClient.HttpClient, never, HttpClient.HttpClient> =
  Effect.map(HttpClient.HttpClient, (client) => configureApiHttpClient(client))

/**
 * Standalone `Layer` providing a `FetchHttpClient`-backed `HttpClient`
 * preconfigured with `credentials: 'include'`, `baseURL` from `env`, and SSR
 * cookie forwarding.
 */
export function createApiHttpClientLayer(
  options?: ApiHttpClientOptions,
): Layer.Layer<HttpClient.HttpClient> {
  return Layer.effect(
    HttpClient.HttpClient,
    Effect.map(HttpClient.HttpClient, (client) => configureApiHttpClient(client, options)),
  ).pipe(
    Layer.provide(FetchHttpClient.layer),
    Layer.provide(
      Layer.mergeAll(
        Layer.succeed(FetchHttpClient.RequestInit, {
          credentials: 'include',
        }),
        Layer.succeed(HttpClient.TracerPropagationEnabled, false),
      ),
    ),
  )
}
