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

export function findSoonestExpiry(
  locksByResource: ReadonlyMap<string, ReadonlyMap<string, RecordLockInfo>>,
): number {
  let soonest = Infinity
  for (const map of locksByResource.values()) {
    for (const info of map.values()) {
      if (info.expiresAt < soonest) {
        soonest = info.expiresAt
      }
    }
  }
  return soonest
}

export function computeRecordSnapshot(
  currentLock: RecordLockInfo | undefined,
  currentHolderTabId: string,
  isAcquiring: boolean,
): RecordLockSnapshot {
  if (currentLock) {
    if (currentLock.holder.tabId === currentHolderTabId) {
      return {
        status: 'acquired',
        isLockedByOther: false,
        isAcquired: true,
        holder: currentLock.holder,
      }
    }
    return {
      status: 'locked-by-other',
      isLockedByOther: true,
      isAcquired: false,
      holder: currentLock.holder,
    }
  }
  if (isAcquiring) {
    return {
      status: 'acquiring',
      isLockedByOther: false,
      isAcquired: false,
      holder: null,
    }
  }
  return IDLE_RECORD_LOCK_SNAPSHOT
}

export function invalidateSnapshotCache(
  cache: Map<string, RecordLockSnapshot>,
  resource: string,
  recordId?: string,
): void {
  if (recordId) {
    cache.delete(lockKey(resource, recordId))
    return
  }
  const prefix = `${resource}:`
  for (const key of cache.keys()) {
    if (key.startsWith(prefix)) {
      cache.delete(key)
    }
  }
}

export function notifyListeners(
  resourceListeners: ReadonlyMap<string, ReadonlySet<() => void>>,
  resource: string,
): void {
  const set = resourceListeners.get(resource)
  if (!set) {
    return
  }
  for (const listener of set) {
    listener()
  }
}

export function updateDraftHolder(draft: Map<string, RecordLockInfo>, holder: LockHolder): boolean {
  let changed = false
  for (const [recordId, info] of draft.entries()) {
    if (info.holder.tabId === holder.tabId) {
      draft.set(recordId, { ...info, holder })
      changed = true
    }
  }
  return changed
}

export interface SafeTransportCalls {
  renewSafe: (resource: string, recordId: string) => Promise<boolean>
  acquireSafe: (resource: string, recordId: string) => Promise<RecordLockAcquireResult>
  releaseSafe: (resource: string, recordId: string) => Promise<void>
}

export function createSafeTransportCalls(
  transport: RecordLockTransport,
  getHolder: () => LockHolder,
  ttlMs: number,
): SafeTransportCalls {
  return {
    renewSafe: (resource, recordId) =>
      transport.renew(resource, recordId, getHolder(), ttlMs).catch(() => false),
    acquireSafe: (resource, recordId) =>
      transport.acquire(resource, recordId, getHolder(), ttlMs).catch(() => ({ ok: false })),
    releaseSafe: (resource, recordId) =>
      transport.release(resource, recordId, getHolder()).catch(() => undefined),
  }
}

export interface TransportEventHandlerDeps {
  getHolder: () => LockHolder
  wanted: ReadonlyMap<string, { resource: string; recordId: string }>
  setResourceLocks: (
    resource: string,
    updater: (draft: Map<string, RecordLockInfo>) => boolean,
  ) => void
  onAutoAcquire: (resource: string, recordId: string) => void
}

export function createTransportEventHandler({
  getHolder,
  wanted,
  setResourceLocks,
  onAutoAcquire,
}: TransportEventHandlerDeps): (event: RecordLockEvent) => void {
  return (event: RecordLockEvent) => {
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
    if (entry && event.holderTabId !== getHolder().tabId) {
      onAutoAcquire(entry.resource, entry.recordId)
    }
  }
}
