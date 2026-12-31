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
      const data = message.data as
        | { kind: 'locked'; lock: RecordLockInfo }
        | { kind: 'unlocked'; resource: string; recordId: string; holderTabId?: string }
        | { kind: 'sync-request'; resource: string }
        | undefined
      if (!data || typeof data !== 'object') {
        return
      }
      pruneExpired()

      if (data.kind === 'locked') {
        const key = lockKey(data.lock.resource, data.lock.recordId)
        locks.set(key, data.lock)
        emit(data.lock.resource, { type: 'locked', lock: data.lock })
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

    async acquire(resource, recordId, holder, ttlMs): Promise<RecordLockAcquireResult> {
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
    },

    async renew(resource, recordId, holder, ttlMs): Promise<boolean> {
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
    },

    async release(resource, recordId, holder): Promise<void> {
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
    },

    destroy() {
      channel?.close()
      channel = null
    },
  }
}

interface PendingRequest {
  resolve: (value: unknown) => void
  timer: ReturnType<typeof setTimeout>
}

function normalizeIncomingLock(raw: RecordLockInfo & { ttlMs?: number }): RecordLockInfo {
  const expiresAt =
    typeof raw.ttlMs === 'number' && Number.isFinite(raw.ttlMs) && raw.ttlMs >= 0
      ? Date.now() + raw.ttlMs
      : raw.expiresAt
  return {
    resource: raw.resource,
    recordId: raw.recordId,
    holder: raw.holder,
    expiresAt,
  }
}

/**
 * WebSocket transport designed for the Redis + WS lock server (`backend/lock-server/server.ts`).
 * Automatically reconnects and re-subscribes active resources.
 */
export function createWebSocketLockTransport(wsUrl: string): RecordLockTransport {
  const listeners = new Map<string, Set<(event: RecordLockEvent) => void>>()
  const reconnectListeners = new Set<() => void>()
  const cachedLocks = new Map<string, Map<string, RecordLockInfo>>()
  const pending = new Map<string, PendingRequest>()
  let socket: WebSocket | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let destroyed = false
  let hasConnectedOnce = false
  let requestCounter = 0

  const emit = (resource: string, event: RecordLockEvent) => {
    const set = listeners.get(resource)
    if (!set) {
      return
    }
    for (const listener of set) {
      listener(event)
    }
  }

  const sendRaw = (payload: Record<string, unknown>) => {
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(payload))
    }
  }

  const connect = () => {
    if (destroyed || typeof WebSocket === 'undefined') {
      return
    }
    if (
      socket &&
      (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)
    ) {
      return
    }
    const ws = new WebSocket(wsUrl)
    socket = ws

    ws.onopen = () => {
      if (socket !== ws) {
        return
      }
      const isReconnect = hasConnectedOnce
      hasConnectedOnce = true
      for (const resource of listeners.keys()) {
        sendRaw({ type: 'subscribe', resource })
      }
      if (isReconnect) {
        for (const listener of reconnectListeners) {
          listener()
        }
      }
    }

    ws.onmessage = (event: MessageEvent<string>) => {
      let msg: Record<string, unknown>
      try {
        msg = JSON.parse(event.data) as Record<string, unknown>
      } catch {
        return
      }

      if (typeof msg.requestId === 'string' && pending.has(msg.requestId)) {
        const entry = pending.get(msg.requestId)!
        clearTimeout(entry.timer)
        pending.delete(msg.requestId)
        if (msg.lock && typeof msg.lock === 'object') {
          entry.resolve({
            ...msg,
            lock: normalizeIncomingLock(msg.lock as RecordLockInfo & { ttlMs?: number }),
          })
        } else {
          entry.resolve(msg)
        }
        return
      }

      if (msg.type === 'snapshot' && typeof msg.resource === 'string' && Array.isArray(msg.locks)) {
        const locksList = (msg.locks as Array<RecordLockInfo & { ttlMs?: number }>).map(
          normalizeIncomingLock,
        )
        const map = new Map<string, RecordLockInfo>()
        for (const l of locksList) {
          map.set(l.recordId, l)
        }
        cachedLocks.set(msg.resource, map)
        emit(msg.resource, {
          type: 'snapshot',
          resource: msg.resource,
          locks: locksList,
        })
      } else if (msg.type === 'locked' && msg.lock && typeof msg.lock === 'object') {
        const lock = normalizeIncomingLock(msg.lock as RecordLockInfo & { ttlMs?: number })
        let map = cachedLocks.get(lock.resource)
        if (!map) {
          map = new Map()
          cachedLocks.set(lock.resource, map)
        }
        map.set(lock.recordId, lock)
        emit(lock.resource, { type: 'locked', lock })
      } else if (
        msg.type === 'unlocked' &&
        typeof msg.resource === 'string' &&
        typeof msg.recordId === 'string'
      ) {
        cachedLocks.get(msg.resource)?.delete(msg.recordId)
        emit(msg.resource, {
          type: 'unlocked',
          resource: msg.resource,
          recordId: msg.recordId,
          holderTabId: typeof msg.holderTabId === 'string' ? msg.holderTabId : undefined,
        })
      }
    }

    ws.onclose = () => {
      if (socket === ws) {
        socket = null
      }
      if (destroyed) {
        return
      }
      if (reconnectTimer) {
        clearTimeout(reconnectTimer)
      }
      reconnectTimer = setTimeout(connect, 2000)
    }
  }

  const ensureConnected = () => {
    destroyed = false
    connect()
  }

  const waitUntilOpen = (timeoutMs = 2500): Promise<boolean> => {
    ensureConnected()
    if (socket && socket.readyState === WebSocket.OPEN) {
      return Promise.resolve(true)
    }
    if (!socket || socket.readyState !== WebSocket.CONNECTING) {
      return Promise.resolve(false)
    }
    const ws = socket
    return new Promise<boolean>((resolve) => {
      const done = (ok: boolean) => {
        clearTimeout(timer)
        ws.removeEventListener('open', onOpen)
        ws.removeEventListener('error', onFail)
        ws.removeEventListener('close', onFail)
        resolve(ok)
      }
      const onOpen = () => done(true)
      const onFail = () => done(false)
      const timer = setTimeout(() => done(false), timeoutMs)
      ws.addEventListener('open', onOpen)
      ws.addEventListener('error', onFail)
      ws.addEventListener('close', onFail)
    })
  }

  const sendRequest = async <TResponse>(
    payload: Record<string, unknown>,
    fallback: TResponse,
  ): Promise<TResponse> => {
    const isOpen = await waitUntilOpen()
    if (!isOpen || !socket || socket.readyState !== WebSocket.OPEN) {
      return fallback
    }
    const requestId = `req-${++requestCounter}`
    return new Promise<TResponse>((resolve) => {
      const timer = setTimeout(() => {
        pending.delete(requestId)
        resolve(fallback)
      }, 4000)
      pending.set(requestId, { resolve: (val) => resolve(val as TResponse), timer })
      sendRaw({ ...payload, requestId })
    })
  }

  return {
    subscribe(resource, listener) {
      ensureConnected()
      let set = listeners.get(resource)
      if (!set) {
        set = new Set()
        listeners.set(resource, set)
        sendRaw({ type: 'subscribe', resource })
      }
      set.add(listener)

      const cached = cachedLocks.get(resource)
      if (cached) {
        listener({ type: 'snapshot', resource, locks: Array.from(cached.values()) })
      }

      return () => {
        set.delete(listener)
        if (set.size === 0) {
          listeners.delete(resource)
          cachedLocks.delete(resource)
          sendRaw({ type: 'unsubscribe', resource })
        }
      }
    },

    async acquire(resource, recordId, holder, ttlMs) {
      return sendRequest<RecordLockAcquireResult>(
        { type: 'acquire', resource, recordId, holder, ttlMs },
        { ok: false },
      )
    },

    async renew(resource, recordId, holder, ttlMs) {
      const res = await sendRequest<{ ok?: boolean }>(
        { type: 'renew', resource, recordId, holder, ttlMs },
        { ok: false },
      )
      return Boolean(res.ok)
    },

    async release(resource, recordId, holder) {
      sendRaw({ type: 'release', resource, recordId, holder })
    },

    onReconnect(listener) {
      reconnectListeners.add(listener)
      return () => {
        reconnectListeners.delete(listener)
      }
    },

    destroy() {
      destroyed = true
      if (reconnectTimer) {
        clearTimeout(reconnectTimer)
        reconnectTimer = null
      }
      for (const entry of pending.values()) {
        clearTimeout(entry.timer)
      }
      pending.clear()
      socket?.close()
      socket = null
    },
  }
}
