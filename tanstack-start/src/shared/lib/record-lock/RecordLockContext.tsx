import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import {
  createRecordLockStore,
  EMPTY_LOCKS,
  IDLE_RECORD_LOCK_SNAPSHOT,
  type RecordLockSnapshot,
  type RecordLockStore,
} from './store'
import { createBroadcastLockTransport, createWebSocketLockTransport } from './transports'
import type { LockHolder, RecordLockInfo, RecordLockStatus, RecordLockTransport } from './types'

const DEFAULT_TTL_MS = 30_000
const DEFAULT_HEARTBEAT_MS = 10_000

function generateTabId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `tab-${Math.random().toString(36).slice(2, 10)}`
}

const noopUnsubscribe = () => undefined

export interface RecordLockContextValue {
  store: RecordLockStore
  transport: RecordLockTransport
  holder: LockHolder
  ttlMs: number
  heartbeatMs: number
}

const RecordLockContext = createContext<RecordLockStore | null>(null)

export interface RecordLockProviderProps {
  store?: RecordLockStore
  transport?: RecordLockTransport
  wsUrl?: string
  holder?: Omit<LockHolder, 'tabId'> & { tabId?: string }
  ttlMs?: number
  heartbeatMs?: number
  children: ReactNode
}

function createDefaultTransport(wsUrl?: string): RecordLockTransport {
  if (wsUrl) {
    return createWebSocketLockTransport(wsUrl)
  }
  return createBroadcastLockTransport()
}

export function RecordLockProvider({
  store: customStore,
  transport: customTransport,
  wsUrl,
  holder: customHolder,
  ttlMs = DEFAULT_TTL_MS,
  heartbeatMs = DEFAULT_HEARTBEAT_MS,
  children,
}: RecordLockProviderProps) {
  const [defaultStore] = useState<RecordLockStore | null>(() => {
    // Never allocate BroadcastChannel / WebSocket / timers during SSR
    if (customStore || typeof window === 'undefined') {
      return null
    }
    const holder: LockHolder = {
      id: customHolder?.id ?? 'local-user',
      name: customHolder?.name ?? 'Current user',
      tabId: customHolder?.tabId ?? generateTabId(),
    }
    return createRecordLockStore({
      transport: customTransport ?? createDefaultTransport(wsUrl),
      holder,
      ttlMs,
      heartbeatMs,
    })
  })

  const store = customStore ?? defaultStore

  useEffect(() => {
    if (!defaultStore || !customHolder) {
      return
    }
    defaultStore.setHolder(customHolder)
  }, [customHolder, defaultStore])

  return <RecordLockContext.Provider value={store}>{children}</RecordLockContext.Provider>
}

export function useRecordLockStore(): RecordLockStore | null {
  return useContext(RecordLockContext)
}

export function useRecordLockContext(): RecordLockContextValue | null {
  const store = useRecordLockStore()
  if (!store) {
    return null
  }
  return {
    store,
    transport: store.transport,
    holder: store.holder,
    ttlMs: store.ttlMs,
    heartbeatMs: store.heartbeatMs,
  }
}

/**
 * Subscribes to all active locks for a given resource via `useSyncExternalStore`.
 * Zero `useEffect`, zero React StrictMode races.
 */
export function useResourceLocks(resource?: string): ReadonlyMap<string, RecordLockInfo> {
  const store = useRecordLockStore()

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!store || !resource) {
        return noopUnsubscribe
      }
      return store.subscribeResource(resource, onStoreChange)
    },
    [resource, store],
  )

  const getSnapshot = useCallback(
    () => (store && resource ? store.getResourceSnapshot(resource) : EMPTY_LOCKS),
    [resource, store],
  )

  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_LOCKS)
}

/**
 * Reads the live lock state for a single record via `useSyncExternalStore`.
 * Pair with imperative `store.acquire()` / `store.release()` in event handlers.
 */
export function useRecordLockState(
  resource?: string,
  recordId?: string | null,
): RecordLockSnapshot {
  const store = useRecordLockStore()

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!store || !resource || !recordId) {
        return noopUnsubscribe
      }
      return store.subscribeResource(resource, onStoreChange)
    },
    [recordId, resource, store],
  )

  const getSnapshot = useCallback(
    () =>
      store && resource && recordId
        ? store.getRecordSnapshot(resource, recordId)
        : IDLE_RECORD_LOCK_SNAPSHOT,
    [recordId, resource, store],
  )

  return useSyncExternalStore(subscribe, getSnapshot, () => IDLE_RECORD_LOCK_SNAPSHOT)
}

export interface UseRecordLockOptions {
  resource?: string
  recordId?: string | null
  enabled?: boolean
}

export interface UseRecordLockResult {
  status: RecordLockStatus
  isLockedByOther: boolean
  isAcquired: boolean
  holder: LockHolder | null
  release: () => Promise<void>
}

/**
 * Declarative convenience hook for route-level edit pages where acquisition is tied to mount.
 * For modals/dialogs, prefer imperative `store.acquire()` / `store.release()` + `useRecordLockState()`.
 */
export function useRecordLock({
  resource,
  recordId,
  enabled = true,
}: UseRecordLockOptions): UseRecordLockResult {
  const store = useRecordLockStore()
  const active = Boolean(store && resource && recordId && enabled)
  const snapshot = useRecordLockState(active ? resource : undefined, active ? recordId : undefined)
  const mountIdRef = useRef(0)
  const activeKeyRef = useRef<string | null>(null)

  const release = useCallback(async () => {
    if (!store || !resource || !recordId) {
      return
    }
    await store.release(resource, recordId)
  }, [recordId, resource, store])

  useEffect(() => {
    if (!store || !resource || !recordId || !enabled) {
      activeKeyRef.current = null
      return
    }

    const myKey = `${resource}:${recordId}`
    const mountId = ++mountIdRef.current
    activeKeyRef.current = myKey

    const shouldRelease = () => mountIdRef.current === mountId || activeKeyRef.current !== myKey

    void store.acquire(resource, recordId)

    return () => {
      queueMicrotask(() => {
        if (shouldRelease()) {
          void store.release(resource, recordId)
        }
      })
    }
  }, [enabled, recordId, resource, store])

  return {
    ...(active ? snapshot : IDLE_RECORD_LOCK_SNAPSHOT),
    release,
  }
}
