import { Duration, Effect, Option } from 'effect'
import {
  decodeWsEventMessage,
  decodeWsReplyEnvelope,
  normalizeIncomingLock,
} from './transport-schemas'
import type {
  RecordLockAcquireResult,
  RecordLockEvent,
  RecordLockInfo,
  RecordLockTransport,
} from './types'

interface PendingRequest {
  resolve: (value: unknown) => void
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
      for (const resource of listeners.keys()) {
        sendRaw({ type: 'subscribe', resource })
      }
      for (const listener of reconnectListeners) {
        listener()
      }
    }

    ws.onmessage = (event: MessageEvent<string>) => {
      let raw: unknown
      try {
        raw = JSON.parse(event.data) as unknown
      } catch {
        return
      }

      const replyOption = decodeWsReplyEnvelope(raw)
      if (Option.isSome(replyOption) && pending.has(replyOption.value.requestId)) {
        const reply = replyOption.value
        const entry = pending.get(reply.requestId)
        pending.delete(reply.requestId)
        if (entry) {
          entry.resolve({
            ok: Boolean(reply.ok),
            lock: reply.lock ? normalizeIncomingLock(reply.lock) : undefined,
            holder: reply.holder,
          })
        }
        return
      }

      const eventOption = decodeWsEventMessage(raw)
      if (Option.isNone(eventOption)) {
        return
      }
      const msg = eventOption.value

      if (msg.type === 'snapshot') {
        const locksList = msg.locks.map(normalizeIncomingLock)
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
      } else if (msg.type === 'locked') {
        const lock = normalizeIncomingLock(msg.lock)
        let map = cachedLocks.get(lock.resource)
        if (!map) {
          map = new Map()
          cachedLocks.set(lock.resource, map)
        }
        map.set(lock.recordId, lock)
        emit(lock.resource, { type: 'locked', lock })
      } else if (msg.type === 'unlocked') {
        cachedLocks.get(msg.resource)?.delete(msg.recordId)
        emit(msg.resource, {
          type: 'unlocked',
          resource: msg.resource,
          recordId: msg.recordId,
          holderTabId: msg.holderTabId,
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
    if (destroyed) {
      return
    }
    connect()
  }

  const waitUntilOpenEffect = (timeoutMs = 2500): Effect.Effect<boolean> =>
    Effect.suspend(() => {
      ensureConnected()
      if (socket && socket.readyState === WebSocket.OPEN) {
        return Effect.succeed(true)
      }
      if (!socket || socket.readyState !== WebSocket.CONNECTING) {
        return Effect.succeed(false)
      }
      const ws = socket
      return Effect.callback<boolean>((resume) => {
        const onOpen = () => resume(Effect.succeed(true))
        const onFail = () => resume(Effect.succeed(false))
        ws.addEventListener('open', onOpen, { once: true })
        ws.addEventListener('error', onFail, { once: true })
        ws.addEventListener('close', onFail, { once: true })
        return Effect.sync(() => {
          ws.removeEventListener('open', onOpen)
          ws.removeEventListener('error', onFail)
          ws.removeEventListener('close', onFail)
        })
      }).pipe(
        Effect.timeoutOption(Duration.millis(timeoutMs)),
        Effect.map(Option.getOrElse(() => false)),
      )
    })

  const sendRequestEffect = <TResponse>(
    payload: Record<string, unknown>,
    fallback: TResponse,
  ): Effect.Effect<TResponse> =>
    Effect.gen(function* () {
      const isOpen = yield* waitUntilOpenEffect()
      if (!isOpen || !socket || socket.readyState !== WebSocket.OPEN) {
        return fallback
      }
      const requestId = `req-${++requestCounter}`
      const maybeResponse = yield* Effect.callback<TResponse>((resume) => {
        pending.set(requestId, {
          resolve: (val) => resume(Effect.succeed(val as TResponse)),
        })
        sendRaw({ ...payload, requestId })
        return Effect.sync(() => {
          pending.delete(requestId)
        })
      }).pipe(Effect.timeoutOption(Duration.millis(4000)))

      return Option.getOrElse(maybeResponse, () => fallback)
    })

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

    acquire(resource, recordId, holder, ttlMs) {
      return Effect.runPromise(
        sendRequestEffect<RecordLockAcquireResult>(
          { type: 'acquire', resource, recordId, holder, ttlMs },
          { ok: false },
        ),
      )
    },

    renew(resource, recordId, holder, ttlMs) {
      return Effect.runPromise(
        sendRequestEffect<{ ok?: boolean }>(
          { type: 'renew', resource, recordId, holder, ttlMs },
          { ok: false },
        ).pipe(Effect.map((res) => Boolean(res.ok))),
      )
    },

    release(resource, recordId, holder) {
      return Effect.runPromise(
        Effect.sync(() => {
          sendRaw({ type: 'release', resource, recordId, holder })
        }),
      )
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
      pending.clear()
      socket?.close()
      socket = null
    },
  }
}
