import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { EMPTY_ABAC_SNAPSHOT, createAbacEvaluator, type AbacEvaluator } from './evaluator'
import type { AbacDecision, AbacSnapshot } from './types'

export interface AbacContextValue extends AbacEvaluator {
  setSnapshot: (next: AbacSnapshot) => void
}

const DEFAULT_CONTEXT: AbacContextValue = {
  ...createAbacEvaluator(EMPTY_ABAC_SNAPSHOT),
  setSnapshot: () => undefined,
}

const AbacContext = createContext<AbacContextValue>(DEFAULT_CONTEXT)

export interface AbacProviderProps {
  snapshot: AbacSnapshot
  onSnapshotChange?: (next: AbacSnapshot) => void
  children: ReactNode
}

export function AbacProvider({ snapshot, onSnapshotChange, children }: AbacProviderProps) {
  const value = useMemo<AbacContextValue>(
    () => ({
      ...createAbacEvaluator(snapshot),
      setSnapshot: (next) => {
        onSnapshotChange?.(next)
      },
    }),
    [onSnapshotChange, snapshot],
  )

  return <AbacContext.Provider value={value}>{children}</AbacContext.Provider>
}

export function useAbac(): AbacContextValue {
  return useContext(AbacContext)
}

export interface AbacGuardProps {
  action: string
  resource: string
  resourceAttributes?: Record<string, unknown>
  environment?: Record<string, unknown>
  fallback?: ReactNode
  children: ReactNode | ((decision: AbacDecision) => ReactNode)
}

export function AbacGuard({
  action,
  resource,
  resourceAttributes,
  environment,
  fallback = null,
  children,
}: AbacGuardProps) {
  const { evaluate } = useAbac()
  const decision = evaluate({ action, resource, resourceAttributes, environment })

  if (typeof children === 'function') {
    return <>{children(decision)}</>
  }

  return <>{decision.allowed ? children : fallback}</>
}
