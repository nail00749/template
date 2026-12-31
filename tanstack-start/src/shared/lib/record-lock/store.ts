import {
  lockKey,
  type LockHolder,
  type RecordLockAcquireResult,
  type RecordLockEvent,
  type RecordLockInfo,
  type RecordLockStatus,
  type RecordLockTransport,
} from './types'

export const EMPTY_LOCKS: ReadonlyMap<string, RecordLockInfo> = new Map()

export interface RecordLockSnapshot {
  status: RecordLockStatus
  isLockedByOther: boolean
  isAcquired: boolean
  holder: LockHolder | null
}

export const IDLE_RECORD_LOCK_SNAPSHOT: RecordLockSnapshot = Object.freeze({
  status: 'idle',
  isLockedByOther: false,
  isAcquired: false,
  holder: null,
})

export interface CreateRecordLockStoreOptions {
  transport: RecordLockTransport
  holder: LockHolder
  ttlMs?: number
  heartbeatMs?: number
}

export interface RecordLockStore {
  readonly transport: RecordLockTransport
  readonly holder: LockHolder
  readonly ttlMs: number
  readonly heartbeatMs: number
  /** Update the current user identity (e.g. after async session load). Preserves tabId. */
  setHolder: (next: Omit<LockHolder, 'tabId'>) => void
  /** Subscribe to changes for a resource (compatible with `useSyncExternalStore`) */
  subscribeResource: (resource: string, listener: () => void) => () => void
  /** Stable immutable map snapshot for `useSyncExternalStore` */
  getResourceSnapshot: (resource: string) => ReadonlyMap<string, RecordLockInfo>
  /** Stable per-record lock snapshot for `useSyncExternalStore` */
  getRecordSnapshot: (resource: string, recordId: string) => RecordLockSnapshot
  /** Acquire a lock imperatively (from event handlers or router lifecycle) */
  acquire: (resource: string, recordId: string) => Promise<RecordLockAcquireResult>
  /** Release a lock imperatively */
  release: (resource: string, recordId: string) => Promise<void>
  /** Release all locks currently held by this store */
  releaseAll: () => void
  /** Tear down timers, pagehide listener, and transport */
  destroy: () => void
}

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
  const heartbeats = new Map<string, ReturnType<typeof setInterval>>()
  let expiryTimer: ReturnType<typeof setTimeout> | null = null

  const invalidateRecordCache = (resource: string, recordId?: string) => {
    if (recordId) {
      recordSnapshotCache.delete(lockKey(resource, recordId))
      return
    }
    const prefix = `${resource}:`
    for (const key of recordSnapshotCache.keys()) {
      if (key.startsWith(prefix)) {
        recordSnapshotCache.delete(key)
      }
    }
  }

  const notifyResource = (resource: string) => {
    const set = resourceListeners.get(resource)
    if (!set) {
      return
    }
    for (const listener of set) {
      listener()
    }
  }

  const scheduleExpirySweep = () => {
    if (expiryTimer) {
      clearTimeout(expiryTimer)
      expiryTimer = null
    }
    let soonest = Infinity
    for (const map of locksByResource.values()) {
      for (const info of map.values()) {
        if (info.expiresAt < soonest) {
          soonest = info.expiresAt
        }
      }
    }
    if (!Number.isFinite(soonest)) {
      return
    }
    const delay = Math.max(50, soonest - Date.now() + 25)
    expiryTimer = setTimeout(() => {
      expiryTimer = null
      pruneExpiredLocks()
    }, delay)
  }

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

  const stopHeartbeat = (key: string) => {
    const timer = heartbeats.get(key)
    if (timer) {
      clearInterval(timer)
      heartbeats.delete(key)
    }
  }

  const pruneExpiredLocks = () => {
    const now = Date.now()
    const toReacquire: Array<{ resource: string; recordId: string }> = []

    for (const [resource, map] of locksByResource.entries()) {
      let hasExpired = false
      for (const info of map.values()) {
        if (info.expiresAt <= now) {
          hasExpired = true
          break
        }
      }
      if (!hasExpired) {
        continue
      }
      setResourceLocks(resource, (draft) => {
        let changed = false
        for (const [recordId, info] of draft.entries()) {
          if (info.expiresAt <= now) {
            draft.delete(recordId)
            changed = true
            const key = lockKey(resource, recordId)
            stopHeartbeat(key)
            if (wanted.has(key)) {
              toReacquire.push({ resource, recordId })
            }
          }
        }
        return changed
      })
    }

    for (const entry of toReacquire) {
      void acquire(entry.resource, entry.recordId)
    }
    scheduleExpirySweep()
  }

  const startHeartbeat = (resource: string, recordId: string) => {
    const key = lockKey(resource, recordId)
    stopHeartbeat(key)
    const timer = setInterval(() => {
      void transport.renew(resource, recordId, currentHolder, ttlMs).then((ok) => {
        if (ok) {
          setResourceLocks(resource, (draft) => {
            const existing = draft.get(recordId)
            if (!existing || existing.holder.tabId !== currentHolder.tabId) {
              return false
            }
            draft.set(recordId, {
              ...existing,
              holder: currentHolder,
              expiresAt: Date.now() + ttlMs,
            })
            return true
          })
          return
        }
        stopHeartbeat(key)
        setResourceLocks(resource, (draft) => {
          const existing = draft.get(recordId)
          if (!existing || existing.holder.tabId !== currentHolder.tabId) {
            return false
          }
          draft.delete(recordId)
          return true
        })
        if (wanted.has(key)) {
          void acquire(resource, recordId)
        }
      })
    }, heartbeatMs)
    heartbeats.set(key, timer)
  }

  const handleTransportEvent = (event: RecordLockEvent) => {
    if (event.type === 'snapshot') {
      const now = Date.now()
      setResourceLocks(event.resource, (draft) => {
        draft.clear()
        for (const lock of event.locks) {
          if (lock.expiresAt > now) {
            draft.set(lock.recordId, lock)
          }
        }
        return true
      })
      return
    }

    if (event.type === 'locked') {
      const { lock } = event
      setResourceLocks(lock.resource, (draft) => {
        draft.set(lock.recordId, lock)
        return true
      })
      return
    }

    // unlocked
    setResourceLocks(event.resource, (draft) => {
      const existing = draft.get(event.recordId)
      if (!existing) {
        return false
      }
      if (event.holderTabId && existing.holder.tabId !== event.holderTabId) {
        return false
      }
      draft.delete(event.recordId)
      return true
    })

    // Auto-acquire if we were waiting on this record in read-only mode
    const key = lockKey(event.resource, event.recordId)
    const entry = wanted.get(key)
    if (entry && event.holderTabId !== currentHolder.tabId) {
      void acquire(entry.resource, entry.recordId)
    }
  }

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

    const result = await transport.acquire(resource, recordId, currentHolder, ttlMs)

    acquiringKeys.delete(key)
    // If released while acquire was in flight, release on the server too
    if (!wanted.has(key)) {
      if (result.ok) {
        void transport.release(resource, recordId, currentHolder)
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

    setResourceLocks(resource, (draft) => {
      const existing = draft.get(recordId)
      if (!existing || existing.holder.tabId !== currentHolder.tabId) {
        return false
      }
      draft.delete(recordId)
      return true
    })

    await transport.release(resource, recordId, currentHolder)
  }

  const releaseAll = () => {
    const entries = Array.from(wanted.entries())
    wanted.clear()
    acquiringKeys.clear()
    for (const [key, entry] of entries) {
      stopHeartbeat(key)
      setResourceLocks(entry.resource, (draft) => {
        const existing = draft.get(entry.recordId)
        if (!existing || existing.holder.tabId !== currentHolder.tabId) {
          return false
        }
        draft.delete(entry.recordId)
        return true
      })
      void transport.release(entry.resource, entry.recordId, currentHolder)
    }
  }

  const unsubReconnect = transport.onReconnect?.(() => {
    for (const entry of wanted.values()) {
      void acquire(entry.resource, entry.recordId)
    }
  })

  const handlePageHide = (event: PageTransitionEvent) => {
    if (event.persisted) {
      return
    }
    releaseAll()
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', handlePageHide)
  }

  const getResourceSnapshot = (resource: string): ReadonlyMap<string, RecordLockInfo> => {
    return locksByResource.get(resource) ?? EMPTY_LOCKS
  }

  const getRecordSnapshot = (resource: string, recordId: string): RecordLockSnapshot => {
    const key = lockKey(resource, recordId)
    const cached = recordSnapshotCache.get(key)
    if (cached) {
      return cached
    }

    const currentLock = locksByResource.get(resource)?.get(recordId)
    let next: RecordLockSnapshot

    if (currentLock) {
      if (currentLock.holder.tabId === currentHolder.tabId) {
        next = {
          status: 'acquired',
          isLockedByOther: false,
          isAcquired: true,
          holder: currentLock.holder,
        }
      } else {
        next = {
          status: 'locked-by-other',
          isLockedByOther: true,
          isAcquired: false,
          holder: currentLock.holder,
        }
      }
    } else if (acquiringKeys.has(key)) {
      next = {
        status: 'acquiring',
        isLockedByOther: false,
        isAcquired: false,
        holder: null,
      }
    } else {
      next = IDLE_RECORD_LOCK_SNAPSHOT
    }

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
    currentHolder = {
      id: next.id,
      name: next.name,
      tabId: currentHolder.tabId,
    }
    for (const resource of locksByResource.keys()) {
      setResourceLocks(resource, (draft) => {
        let changed = false
        for (const [recordId, info] of draft.entries()) {
          if (info.holder.tabId === currentHolder.tabId) {
            draft.set(recordId, { ...info, holder: currentHolder })
            changed = true
          }
        }
        return changed
      })
    }
  }

  const destroy = () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', handlePageHide)
    }
    if (expiryTimer) {
      clearTimeout(expiryTimer)
      expiryTimer = null
    }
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
