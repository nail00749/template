import { createIsomorphicFn } from '@tanstack/react-start'
import { EMPTY_ABAC_SNAPSHOT } from './evaluator'
import type { AbacSnapshot } from './types'

/**
 * Resolves the per-request ABAC snapshot on the server for SSR and hydration.
 * Projects can extend the server branch to read session claims or load policy rules per request.
 */
export const getRequestAbac = createIsomorphicFn()
  .server(async (): Promise<AbacSnapshot> => EMPTY_ABAC_SNAPSHOT)
  .client((): AbacSnapshot => EMPTY_ABAC_SNAPSHOT)
