import { Effect, Option } from 'effect'
import { decodeBroadcastMessage, normalizeIncomingLock } from './transport-schemas'
import {
  lockKey,
  type RecordLockAcquireResult,
  type RecordLockEvent,
  type RecordLockInfo,
  type RecordLockTransport,
} from './types'

/**
 * In-memory + BroadcastChannel transport for multi-tab browser locking without a Redis server.
 * Great for local dev, Storybook/UI-kit demos, and unit tests.
 */
export function createBroadcastLockTransport(
  channelName = 'gvozdla-record-locks',
): RecordLockTransport {
  const locks = new Map<string, RecordLockInfo>()
  const listeners = new Map<string, Set<(event: RecordLockEvent) => void>>()

  let channel: BroadcastChannel | null = null

  const pruneExpired = () => {
    const now = Date.now()
    for (const [key, info] of locks.entries()) {
      if (info.expiresAt <= now) {
        locks.delete(key)
        emit(info.resource, {
          type: 'unlocked',
          resource: info.resource,
          recordId: info.recordId,
          holderTabId: info.holder.tabId,
        })
      }
    }
  }

  const emit = (resource: string, event: RecordLockEvent) => {
    const set = listeners.get(resource)
    if (!set) {
      return
    }
    for (const listener of set) {
      listener(event)
    }
  }

  const ensureChannel = () => {
    if (channel || typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
      return channel
    }
    channel = new BroadcastChannel(channelName)
    channel.onmessage = (message: MessageEvent<unknown>) => {
      const decoded = decodeBroadcastMessage(message.data)
      if (Option.isNone(decoded)) {
        return
      }
      const data = decoded.value
      pruneExpired()

      if (data.kind === 'locked') {
        const lock = normalizeIncomingLock(data.lock)
        const key = lockKey(lock.resource, lock.recordId)
        locks.set(key, lock)
        emit(lock.resource, { type: 'locked', lock })
      } else if (data.kind === 'unlocked') {
        const key = lockKey(data.resource, data.recordId)
        const existing = locks.get(key)
        if (!existing || !data.holderTabId || existing.holder.tabId === data.holderTabId) {
          locks.delete(key)
          emit(data.resource, {
            type: 'unlocked',
            resource: data.resource,
            recordId: data.recordId,
            holderTabId: data.holderTabId,
          })
        }
      } else if (data.kind === 'sync-request') {
        for (const info of locks.values()) {
          if (info.resource === data.resource) {
            post({ kind: 'locked', lock: info })
          }
        }
      }
    }
    return channel
  }

  const post = (payload: Record<string, unknown>) => {
    try {
      ensureChannel()?.postMessage(payload)
    } catch {
      // Channel closed or unavailable
    }
  }

  return {
    subscribe(resource, listener) {
      ensureChannel()
      pruneExpired()
      let set = listeners.get(resource)
      if (!set) {
        set = new Set()
        listeners.set(resource, set)
      }
      set.add(listener)

      const current: RecordLockInfo[] = []
      for (const info of locks.values()) {
        if (info.resource === resource) {
          current.push(info)
        }
      }
      listener({ type: 'snapshot', resource, locks: current })
      post({ kind: 'sync-request', resource })

      return () => {
        set.delete(listener)
        if (set.size === 0) {
          listeners.delete(resource)
        }
      }
    },

    acquire(resource, recordId, holder, ttlMs): Promise<RecordLockAcquireResult> {
      return Effect.runPromise(
        Effect.sync(() => {
          pruneExpired()
          const key = lockKey(resource, recordId)
          const existing = locks.get(key)

          if (existing && existing.holder.tabId !== holder.tabId) {
            return { ok: false, lock: existing, holder: existing.holder }
          }

          const next: RecordLockInfo = {
            resource,
            recordId,
            holder,
            expiresAt: Date.now() + ttlMs,
          }
          locks.set(key, next)
          emit(resource, { type: 'locked', lock: next })
          post({ kind: 'locked', lock: next })
          return { ok: true, lock: next }
        }),
      )
    },

    renew(resource, recordId, holder, ttlMs): Promise<boolean> {
      return Effect.runPromise(
        Effect.sync(() => {
          pruneExpired()
          const key = lockKey(resource, recordId)
          const existing = locks.get(key)
          if (!existing || existing.holder.tabId !== holder.tabId) {
            return false
          }
          const next: RecordLockInfo = { ...existing, expiresAt: Date.now() + ttlMs }
          locks.set(key, next)
          post({ kind: 'locked', lock: next })
          return true
        }),
      )
    },

    release(resource, recordId, holder): Promise<void> {
      return Effect.runPromise(
        Effect.sync(() => {
          const key = lockKey(resource, recordId)
          const existing = locks.get(key)
          if (!existing || existing.holder.tabId !== holder.tabId) {
            return
          }
          locks.delete(key)
          emit(resource, {
            type: 'unlocked',
            resource,
            recordId,
            holderTabId: holder.tabId,
          })
          post({ kind: 'unlocked', resource, recordId, holderTabId: holder.tabId })
        }),
      )
    },

    destroy() {
      channel?.close()
      channel = null
    },
  }
}
