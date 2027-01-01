import { Cause, Effect, Exit, Layer, ManagedRuntime } from 'effect'
import { FetchHttpClient, HttpClient } from 'effect/http'
import { normalizeHttpErrorToApiError } from '@/shared/api/http-utils'

const FetchHttpClientLive = FetchHttpClient.layer.pipe(
  Layer.provide(
    Layer.mergeAll(
      Layer.succeed(FetchHttpClient.RequestInit, {
        credentials: 'include',
      }),
      Layer.succeed(HttpClient.TracerPropagationEnabled, false),
    ),
  ),
)

export const AppLayer = FetchHttpClientLive

export type AppServices = HttpClient.HttpClient

export const AppRuntime = ManagedRuntime.make(AppLayer)

export interface RunEffectOptions {
  signal?: AbortSignal
}

export async function runEffect<A, E>(
  effect: Effect.Effect<A, E, AppServices>,
  options?: RunEffectOptions,
): Promise<A> {
  if (options?.signal?.aborted) {
    throw new DOMException('The operation was aborted.', 'AbortError')
  }

  const exit = await AppRuntime.runPromiseExit(effect, {
    signal: options?.signal,
  })

  if (Exit.isSuccess(exit)) {
    return exit.value
  }

  if (options?.signal?.aborted || Cause.hasInterruptsOnly(exit.cause)) {
    throw new DOMException('The operation was aborted.', 'AbortError')
  }

  throw await normalizeHttpErrorToApiError(Cause.squash(exit.cause))
}

export function effectQueryFn<A, E>(
  factory: (context: { signal?: AbortSignal }) => Effect.Effect<A, E, AppServices>,
): (context: { signal?: AbortSignal }) => Promise<A> {
  return ({ signal }) => runEffect(factory({ signal }), { signal })
}

export function effectMutationFn<TVariables, A, E>(
  factory: (variables: TVariables) => Effect.Effect<A, E, AppServices>,
): (variables: TVariables) => Promise<A> {
  return (variables) => runEffect(factory(variables))
}
