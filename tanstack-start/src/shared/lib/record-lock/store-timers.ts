import { findSoonestExpiry } from './store-helpers'
import { lockKey, type LockHolder, type RecordLockInfo } from './types'

type SetResourceLocks = (
  resource: string,
  updater: (draft: Map<string, RecordLockInfo>) => boolean,
) => void

export interface HeartbeatManagerDeps {
  heartbeatMs: number
  ttlMs: number
  getHolder: () => LockHolder
  renewSafe: (resource: string, recordId: string) => Promise<boolean>
  setResourceLocks: SetResourceLocks
  isWanted: (key: string) => boolean
  onReacquire: (resource: string, recordId: string) => void
}

export interface HeartbeatManager {
  startHeartbeat: (resource: string, recordId: string) => void
  stopHeartbeat: (key: string) => void
}

export function createHeartbeatManager({
  heartbeatMs,
  ttlMs,
  getHolder,
  renewSafe,
  setResourceLocks,
  isWanted,
  onReacquire,
}: HeartbeatManagerDeps): HeartbeatManager {
  const heartbeats = new Map<string, ReturnType<typeof setInterval>>()

  const stopHeartbeat = (key: string) => {
    const timer = heartbeats.get(key)
    if (timer) {
      clearInterval(timer)
      heartbeats.delete(key)
    }
  }

  const startHeartbeat = (resource: string, recordId: string) => {
    const key = lockKey(resource, recordId)
    stopHeartbeat(key)
    const timer = setInterval(() => {
      void renewSafe(resource, recordId).then((ok) => {
        const holder = getHolder()
        if (ok) {
          setResourceLocks(resource, (draft) => {
            const existing = draft.get(recordId)
            if (!existing || existing.holder.tabId !== holder.tabId) {
              return false
            }
            draft.set(recordId, {
              ...existing,
              holder,
              expiresAt: Date.now() + ttlMs,
            })
            return true
          })
          return
        }
        stopHeartbeat(key)
        setResourceLocks(resource, (draft) => {
          const existing = draft.get(recordId)
          if (!existing || existing.holder.tabId !== holder.tabId) {
            return false
          }
          draft.delete(recordId)
          return true
        })
        if (isWanted(key)) {
          onReacquire(resource, recordId)
        }
      })
    }, heartbeatMs)
    heartbeats.set(key, timer)
  }

  return { startHeartbeat, stopHeartbeat }
}

export interface ExpiryManagerDeps {
  locksByResource: ReadonlyMap<string, ReadonlyMap<string, RecordLockInfo>>
  isWanted: (key: string) => boolean
  setResourceLocks: SetResourceLocks
  stopHeartbeat: (key: string) => void
  onReacquire: (resource: string, recordId: string) => void
}

export interface ExpiryManager {
  scheduleExpirySweep: () => void
  clearExpiryTimer: () => void
}

export function createExpiryManager({
  locksByResource,
  isWanted,
  setResourceLocks,
  stopHeartbeat,
  onReacquire,
}: ExpiryManagerDeps): ExpiryManager {
  let expiryTimer: ReturnType<typeof setTimeout> | null = null

  const clearExpiryTimer = () => {
    if (expiryTimer) {
      clearTimeout(expiryTimer)
      expiryTimer = null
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
            if (isWanted(key)) {
              toReacquire.push({ resource, recordId })
            }
          }
        }
        return changed
      })
    }

    for (const entry of toReacquire) {
      onReacquire(entry.resource, entry.recordId)
    }
    scheduleExpirySweep()
  }

  const scheduleExpirySweep = () => {
    clearExpiryTimer()
    const soonest = findSoonestExpiry(locksByResource)
    if (!Number.isFinite(soonest)) {
      return
    }
    const delay = Math.max(50, soonest - Date.now() + 25)
    expiryTimer = setTimeout(() => {
      expiryTimer = null
      pruneExpiredLocks()
    }, delay)
  }

  return { scheduleExpirySweep, clearExpiryTimer }
}
