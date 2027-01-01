import {
  computeRecordSnapshot,
  createSafeTransportCalls,
  createTransportEventHandler,
  EMPTY_LOCKS,
  invalidateSnapshotCache,
  notifyListeners,
  updateDraftHolder,
  type CreateRecordLockStoreOptions,
  type RecordLockSnapshot,
  type RecordLockStore,
} from './store-helpers'
import { createExpiryManager, createHeartbeatManager } from './store-timers'
import {
  lockKey,
  type LockHolder,
  type RecordLockAcquireResult,
  type RecordLockInfo,
} from './types'

export {
  EMPTY_LOCKS,
  IDLE_RECORD_LOCK_SNAPSHOT,
  type CreateRecordLockStoreOptions,
  type RecordLockSnapshot,
  type RecordLockStore,
} from './store-helpers'

const DEFAULT_TTL_MS = 30_000
const DEFAULT_HEARTBEAT_MS = 10_000

/**
 * Framework-agnostic external store for distributed record locks.
 * Lives outside React's render/effect lifecycle — immune to StrictMode double-mounts
 * and consumed via `useSyncExternalStore`.
 */
export function createRecordLockStore({
  transport,
  holder: initialHolder,
  ttlMs = DEFAULT_TTL_MS,
  heartbeatMs = DEFAULT_HEARTBEAT_MS,
}: CreateRecordLockStoreOptions): RecordLockStore {
  let currentHolder: LockHolder = initialHolder

  const locksByResource = new Map<string, ReadonlyMap<string, RecordLockInfo>>()
  const resourceListeners = new Map<string, Set<() => void>>()
  const transportUnsubs = new Map<string, () => void>()
  const recordSnapshotCache = new Map<string, RecordLockSnapshot>()

  const wanted = new Map<string, { resource: string; recordId: string }>()
  const acquiringKeys = new Set<string>()

  const invalidateRecordCache = (resource: string, recordId?: string) => {
    invalidateSnapshotCache(recordSnapshotCache, resource, recordId)
  }

  const notifyResource = (resource: string) => {
    notifyListeners(resourceListeners, resource)
  }

  let scheduleExpirySweep = () => {}

  const setResourceLocks = (
    resource: string,
    updater: (draft: Map<string, RecordLockInfo>) => boolean,
  ) => {
    const prev = locksByResource.get(resource) ?? EMPTY_LOCKS
    const draft = new Map(prev)
    const changed = updater(draft)
    if (!changed) {
      return
    }
    locksByResource.set(resource, draft)
    invalidateRecordCache(resource)
    notifyResource(resource)
    scheduleExpirySweep()
  }

  const removeOwnLock = (resource: string, recordId: string) => {
    setResourceLocks(resource, (draft) => {
      const existing = draft.get(recordId)
      if (!existing || existing.holder.tabId !== currentHolder.tabId) {
        return false
      }
      draft.delete(recordId)
      return true
    })
  }

  const { renewSafe, acquireSafe, releaseSafe } = createSafeTransportCalls(
    transport,
    () => currentHolder,
    ttlMs,
  )

  const onReacquire = (resource: string, recordId: string) => {
    void acquire(resource, recordId)
  }

  const { startHeartbeat, stopHeartbeat } = createHeartbeatManager({
    heartbeatMs,
    ttlMs,
    getHolder: () => currentHolder,
    renewSafe,
    setResourceLocks,
    isWanted: (key) => wanted.has(key),
    onReacquire,
  })

  const expiryManager = createExpiryManager({
    locksByResource,
    isWanted: (key) => wanted.has(key),
    setResourceLocks,
    stopHeartbeat,
    onReacquire,
  })
  scheduleExpirySweep = expiryManager.scheduleExpirySweep

  const handleTransportEvent = createTransportEventHandler({
    getHolder: () => currentHolder,
    wanted,
    setResourceLocks,
    onAutoAcquire: onReacquire,
  })

  const ensureTransportSubscription = (resource: string) => {
    if (transportUnsubs.has(resource)) {
      return
    }
    const unsub = transport.subscribe(resource, handleTransportEvent)
    transportUnsubs.set(resource, unsub)
  }

  const acquire = async (resource: string, recordId: string): Promise<RecordLockAcquireResult> => {
    const key = lockKey(resource, recordId)
    ensureTransportSubscription(resource)

    wanted.set(key, { resource, recordId })
    acquiringKeys.add(key)
    invalidateRecordCache(resource, recordId)
    notifyResource(resource)

    const result = await acquireSafe(resource, recordId)

    acquiringKeys.delete(key)
    // If released while acquire was in flight, release on the server too
    if (!wanted.has(key)) {
      if (result.ok) {
        void releaseSafe(resource, recordId)
      }
      invalidateRecordCache(resource, recordId)
      notifyResource(resource)
      return { ok: false }
    }

    if (result.ok && result.lock) {
      const acquiredLock = result.lock
      setResourceLocks(resource, (draft) => {
        draft.set(recordId, acquiredLock)
        return true
      })
      startHeartbeat(resource, recordId)
    } else if (result.lock) {
      const remoteLock = result.lock
      setResourceLocks(resource, (draft) => {
        draft.set(recordId, remoteLock)
        return true
      })
    } else {
      invalidateRecordCache(resource, recordId)
      notifyResource(resource)
    }

    return result
  }

  const release = async (resource: string, recordId: string): Promise<void> => {
    const key = lockKey(resource, recordId)
    wanted.delete(key)
    acquiringKeys.delete(key)
    stopHeartbeat(key)
    removeOwnLock(resource, recordId)
    await releaseSafe(resource, recordId)
  }

  const releaseAll = () => {
    const entries = Array.from(wanted.entries())
    wanted.clear()
    acquiringKeys.clear()
    for (const [key, entry] of entries) {
      stopHeartbeat(key)
      removeOwnLock(entry.resource, entry.recordId)
      void releaseSafe(entry.resource, entry.recordId)
    }
  }

  const unsubReconnect = transport.onReconnect?.(() => {
    for (const entry of wanted.values()) {
      void acquire(entry.resource, entry.recordId)
    }
  })

  const handlePageHide = (event: PageTransitionEvent) => {
    if (!event.persisted) {
      releaseAll()
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', handlePageHide)
  }

  const getResourceSnapshot = (resource: string): ReadonlyMap<string, RecordLockInfo> =>
    locksByResource.get(resource) ?? EMPTY_LOCKS

  const getRecordSnapshot = (resource: string, recordId: string): RecordLockSnapshot => {
    const key = lockKey(resource, recordId)
    const cached = recordSnapshotCache.get(key)
    if (cached) {
      return cached
    }
    const currentLock = locksByResource.get(resource)?.get(recordId)
    const next = computeRecordSnapshot(currentLock, currentHolder.tabId, acquiringKeys.has(key))
    recordSnapshotCache.set(key, next)
    return next
  }

  const subscribeResource = (resource: string, listener: () => void) => {
    let set = resourceListeners.get(resource)
    if (!set) {
      set = new Set()
      resourceListeners.set(resource, set)
    }
    set.add(listener)
    ensureTransportSubscription(resource)

    return () => {
      set.delete(listener)
      if (set.size === 0) {
        resourceListeners.delete(resource)
        const unsub = transportUnsubs.get(resource)
        if (unsub) {
          unsub()
          transportUnsubs.delete(resource)
        }
      }
    }
  }

  const setHolder = (next: Omit<LockHolder, 'tabId'>) => {
    currentHolder = { id: next.id, name: next.name, tabId: currentHolder.tabId }
    for (const resource of locksByResource.keys()) {
      setResourceLocks(resource, (draft) => updateDraftHolder(draft, currentHolder))
    }
  }

  const destroy = () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', handlePageHide)
    }
    expiryManager.clearExpiryTimer()
    unsubReconnect?.()
    releaseAll()
    for (const unsub of transportUnsubs.values()) {
      unsub()
    }
    transportUnsubs.clear()
    resourceListeners.clear()
    recordSnapshotCache.clear()
    locksByResource.clear()
    transport.destroy?.()
  }

  return {
    transport,
    get holder() {
      return currentHolder
    },
    ttlMs,
    heartbeatMs,
    setHolder,
    subscribeResource,
    getResourceSnapshot,
    getRecordSnapshot,
    acquire,
    release,
    releaseAll,
    destroy,
  }
}
