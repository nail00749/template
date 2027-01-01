import { RedisClient } from 'bun'
import { Config, Context, Data, Effect, Layer, ManagedRuntime, Option, Schema } from 'effect'

export const DEFAULT_TTL_MS = 30_000
export const MIN_TTL_MS = 1_000
export const MAX_TTL_MS = 120_000
export const SAFE_SEGMENT_RE = /^[a-zA-Z0-9._-]{1,128}$/
export const REDIS_EVENTS_CHANNEL = 'locks:events'

export class RedisLockError extends Data.TaggedError('RedisLockError')<{
  readonly message: string
  readonly cause?: unknown
}> {}

export class InvalidMessageError extends Data.TaggedError('InvalidMessageError')<{
  readonly message: string
  readonly requestId?: string
  readonly respondWithFailure: boolean
  readonly cause?: unknown
}> {}

export const LockServerConfig = Config.all({
  port: Config.Port('LOCK_SERVER_PORT').pipe(Config.withDefault(4100)),
  redisUrl: Config.String('REDIS_URL').pipe(Config.withDefault('redis://127.0.0.1:6379')),
  allowedOrigins: Config.String('LOCK_ALLOWED_ORIGINS').pipe(
    Config.withDefault(''),
    Config.map((raw) =>
      raw
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ),
})

export type LockServerConfigValues = Effect.Success<typeof LockServerConfig>

export const SafeSegmentSchema = Schema.String.check(
  Schema.makeFilter((value) => SAFE_SEGMENT_RE.test(value) || `Invalid segment: ${value}`),
)

const NonBlankStringSchema = Schema.String.check(
  Schema.makeFilter((value) => value.trim().length > 0 || 'String must not be blank'),
)

export const LockHolderSchema = Schema.Struct({
  id: NonBlankStringSchema,
  name: NonBlankStringSchema,
  tabId: NonBlankStringSchema,
})

export interface LockHolder {
  id: string
  name: string
  tabId: string
}

export const RecordLockInfoSchema = Schema.Struct({
  resource: SafeSegmentSchema,
  recordId: SafeSegmentSchema,
  holder: LockHolderSchema,
  expiresAt: Schema.Finite,
  ttlMs: Schema.optionalKey(Schema.Finite),
})

export interface RecordLockInfo {
  resource: string
  recordId: string
  holder: LockHolder
  expiresAt: number
  ttlMs?: number
}

export const StoredRecordLockSchema = Schema.Struct({
  resource: SafeSegmentSchema,
  recordId: SafeSegmentSchema,
  holder: LockHolderSchema,
  expiresAt: Schema.Finite,
  ttlMs: Schema.optionalKey(Schema.Finite),
  connectionId: Schema.NonEmptyString,
})

export interface StoredRecordLock extends RecordLockInfo {
  connectionId: string
}

export const SubscribeMessageSchema = Schema.Struct({
  type: Schema.Literal('subscribe'),
  resource: SafeSegmentSchema,
  requestId: Schema.optionalKey(Schema.Unknown),
})

export const UnsubscribeMessageSchema = Schema.Struct({
  type: Schema.Literal('unsubscribe'),
  resource: SafeSegmentSchema,
  requestId: Schema.optionalKey(Schema.Unknown),
})

export const AcquireMessageSchema = Schema.Struct({
  type: Schema.Literal('acquire'),
  resource: SafeSegmentSchema,
  recordId: SafeSegmentSchema,
  holder: LockHolderSchema,
  ttlMs: Schema.optionalKey(Schema.Unknown),
  requestId: Schema.optionalKey(Schema.Unknown),
})

export const RenewMessageSchema = Schema.Struct({
  type: Schema.Literal('renew'),
  resource: SafeSegmentSchema,
  recordId: SafeSegmentSchema,
  holder: LockHolderSchema,
  ttlMs: Schema.optionalKey(Schema.Unknown),
  requestId: Schema.optionalKey(Schema.Unknown),
})

export const ReleaseMessageSchema = Schema.Struct({
  type: Schema.Literal('release'),
  resource: SafeSegmentSchema,
  recordId: SafeSegmentSchema,
  holder: Schema.optionalKey(Schema.Unknown),
  requestId: Schema.optionalKey(Schema.Unknown),
})

export const WsIncomingMessageSchema = Schema.Union([
  SubscribeMessageSchema,
  UnsubscribeMessageSchema,
  AcquireMessageSchema,
  RenewMessageSchema,
  ReleaseMessageSchema,
])

export type WsIncomingMessage =
  | { type: 'subscribe'; resource: string; requestId?: string }
  | { type: 'unsubscribe'; resource: string; requestId?: string }
  | {
      type: 'acquire'
      resource: string
      recordId: string
      holder: LockHolder
      ttlMs: number
      requestId?: string
    }
  | {
      type: 'renew'
      resource: string
      recordId: string
      holder: LockHolder
      ttlMs: number
      requestId?: string
    }
  | {
      type: 'release'
      resource: string
      recordId: string
      holder: LockHolder | null
      requestId?: string
    }

export interface ClientSocketData {
  connectionId: string
  closed: boolean
  heldLocks: Map<string, { resource: string; recordId: string }>
}

export interface LockWebSocket {
  readonly data: ClientSocketData
  send(data: string): unknown
  subscribe(topic: string): unknown
  unsubscribe(topic: string): unknown
}

export interface AcquireLockResult {
  ok: boolean
  lock?: RecordLockInfo
  holder?: LockHolder
}

export interface LockStoreService {
  readonly listResourceLocks: (resource: string) => Effect.Effect<RecordLockInfo[], RedisLockError>
  readonly acquireLock: (
    resource: string,
    recordId: string,
    holder: LockHolder,
    connectionId: string,
    ttlMs: number,
  ) => Effect.Effect<AcquireLockResult, RedisLockError>
  readonly renewLock: (
    resource: string,
    recordId: string,
    holder: LockHolder,
    connectionId: string,
    ttlMs: number,
  ) => Effect.Effect<boolean, RedisLockError>
  readonly releaseLock: (
    resource: string,
    recordId: string,
    connectionId: string,
    holderTabId?: string,
  ) => Effect.Effect<void, RedisLockError>
}

export class LockStore extends Context.Service<LockStore, LockStoreService>()('LockStore') {}

const RENEW_LUA = `
local raw = redis.call('GET', KEYS[1])
if not raw then return 0 end
local ok, data = pcall(cjson.decode, raw)
if not ok or type(data) ~= 'table' then return 0 end
if data.connectionId == ARGV[1] then
  redis.call('SET', KEYS[1], ARGV[2], 'PX', tonumber(ARGV[3]))
  return 1
end
return 0
`

const RELEASE_LUA = `
local raw = redis.call('GET', KEYS[1])
if not raw then return 0 end
local ok, data = pcall(cjson.decode, raw)
if not ok or type(data) ~= 'table' then return 0 end
if data.connectionId == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0
`

export const keyOf = (resource: string, recordId: string) => `lock:${resource}:${recordId}`
export const pubsubChannel = (resource: string) => `locks:${resource}`

export function isValidSegment(value: unknown): value is string {
  return Option.isSome(Schema.decodeUnknownOption(SafeSegmentSchema)(value))
}

export function clampTtlMs(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) {
    return DEFAULT_TTL_MS
  }
  return Math.min(Math.max(Math.trunc(raw), MIN_TTL_MS), MAX_TTL_MS)
}

export function sanitizeHolder(raw: unknown): LockHolder | null {
  const decoded = Schema.decodeUnknownOption(LockHolderSchema)(raw)
  if (Option.isNone(decoded)) {
    return null
  }
  return {
    id: decoded.value.id.slice(0, 128),
    name: decoded.value.name.slice(0, 128),
    tabId: decoded.value.tabId.slice(0, 128),
  }
}

export function toPublicLock(stored: StoredRecordLock): RecordLockInfo {
  return {
    resource: stored.resource,
    recordId: stored.recordId,
    holder: stored.holder,
    expiresAt: stored.expiresAt,
    ttlMs: Math.max(0, stored.expiresAt - Date.now()),
  }
}

export function safeParseStoredLock(raw: string | null): StoredRecordLock | null {
  if (!raw) {
    return null
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    const decoded = Schema.decodeUnknownOption(StoredRecordLockSchema)(parsed)
    if (Option.isNone(decoded)) {
      return null
    }
    return {
      resource: decoded.value.resource,
      recordId: decoded.value.recordId,
      holder: {
        id: decoded.value.holder.id.slice(0, 128),
        name: decoded.value.holder.name.slice(0, 128),
        tabId: decoded.value.holder.tabId.slice(0, 128),
      },
      expiresAt: decoded.value.expiresAt,
      connectionId: decoded.value.connectionId,
      ...(decoded.value.ttlMs !== undefined ? { ttlMs: decoded.value.ttlMs } : {}),
    }
  } catch {
    return null
  }
}

export function parseWsMessageEffect(
  rawMessage: string | Buffer | Uint8Array,
): Effect.Effect<WsIncomingMessage, InvalidMessageError> {
  return Effect.gen(function* () {
    const parsed = yield* Effect.try({
      try: () => JSON.parse(String(rawMessage)) as unknown,
      catch: (cause) =>
        new InvalidMessageError({
          message: 'Invalid JSON payload',
          respondWithFailure: false,
          cause,
        }),
    })

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return yield* Effect.fail(
        new InvalidMessageError({
          message: 'Message must be a JSON object',
          respondWithFailure: false,
        }),
      )
    }

    const obj = parsed as Record<string, unknown>
    const requestId = typeof obj.requestId === 'string' ? obj.requestId : undefined
    const type = obj.type
    const isAckable = type === 'acquire' || type === 'renew'

    const decoded = yield* Schema.decodeUnknownEffect(WsIncomingMessageSchema)(obj).pipe(
      Effect.mapError((cause) => {
        const hasValidTarget = isValidSegment(obj.resource) && isValidSegment(obj.recordId)
        return new InvalidMessageError({
          message: 'Invalid WebSocket message payload',
          requestId,
          respondWithFailure: isAckable && (requestId !== undefined || hasValidTarget),
          cause,
        })
      }),
    )

    switch (decoded.type) {
      case 'subscribe':
        return {
          type: 'subscribe',
          resource: decoded.resource,
          requestId,
        }
      case 'unsubscribe':
        return {
          type: 'unsubscribe',
          resource: decoded.resource,
          requestId,
        }
      case 'acquire':
        return {
          type: 'acquire',
          resource: decoded.resource,
          recordId: decoded.recordId,
          holder: {
            id: decoded.holder.id.slice(0, 128),
            name: decoded.holder.name.slice(0, 128),
            tabId: decoded.holder.tabId.slice(0, 128),
          },
          ttlMs: clampTtlMs(decoded.ttlMs),
          requestId,
        }
      case 'renew':
        return {
          type: 'renew',
          resource: decoded.resource,
          recordId: decoded.recordId,
          holder: {
            id: decoded.holder.id.slice(0, 128),
            name: decoded.holder.name.slice(0, 128),
            tabId: decoded.holder.tabId.slice(0, 128),
          },
          ttlMs: clampTtlMs(decoded.ttlMs),
          requestId,
        }
      case 'release':
        return {
          type: 'release',
          resource: decoded.resource,
          recordId: decoded.recordId,
          holder: sanitizeHolder(decoded.holder),
          requestId,
        }
    }
  })
}

export function makeRedisLockStore(redis: RedisClient): LockStoreService {
  const sendCommand = (command: string, args: string[]): Effect.Effect<unknown, RedisLockError> =>
    Effect.tryPromise({
      try: () => redis.send(command, args),
      catch: (cause) =>
        new RedisLockError({
          message: `Redis ${command} failed: ${cause instanceof Error ? cause.message : String(cause)}`,
          cause,
        }),
    })

  const publishLockEvent = (
    resource: string,
    event: Record<string, unknown>,
  ): Effect.Effect<void, RedisLockError> =>
    sendCommand('PUBLISH', [
      REDIS_EVENTS_CHANNEL,
      JSON.stringify({
        channel: pubsubChannel(resource),
        payload: JSON.stringify(event),
      }),
    ]).pipe(Effect.asVoid)

  const scanResourceKeys = (resource: string): Effect.Effect<string[], RedisLockError> =>
    Effect.gen(function* () {
      const pattern = `lock:${resource}:*`
      const keys: string[] = []
      let cursor = '0'

      do {
        const reply = (yield* sendCommand('SCAN', [
          cursor,
          'MATCH',
          pattern,
          'COUNT',
          '100',
        ])) as [string, string[]]
        if (!Array.isArray(reply) || reply.length < 2) {
          break
        }
        cursor = String(reply[0])
        if (Array.isArray(reply[1])) {
          keys.push(...reply[1])
        }
      } while (cursor !== '0')

      return keys
    })

  return {
    listResourceLocks: (resource) =>
      Effect.gen(function* () {
        const keys = yield* scanResourceKeys(resource)
        if (keys.length === 0) {
          return []
        }
        const values = (yield* sendCommand('MGET', keys)) as Array<string | null>
        const now = Date.now()
        const result: RecordLockInfo[] = []
        for (const raw of values) {
          const parsed = safeParseStoredLock(raw)
          if (parsed && parsed.expiresAt > now) {
            result.push(toPublicLock(parsed))
          }
        }
        return result
      }),

    acquireLock: (resource, recordId, holder, connectionId, ttlMs) =>
      Effect.gen(function* () {
        const key = keyOf(resource, recordId)
        const stored: StoredRecordLock = {
          resource,
          recordId,
          holder,
          connectionId,
          expiresAt: Date.now() + ttlMs,
        }
        const serialized = JSON.stringify(stored)

        // Atomic SET NX PX
        const setResult = yield* sendCommand('SET', [key, serialized, 'NX', 'PX', String(ttlMs)])
        if (setResult === 'OK') {
          const publicLock = toPublicLock(stored)
          yield* publishLockEvent(resource, { type: 'locked', lock: publicLock })
          return { ok: true, lock: publicLock }
        }

        // Already locked — inspect owner; renew only if held by the same connection
        const rawExisting = (yield* sendCommand('GET', [key])) as string | null
        const existing = safeParseStoredLock(rawExisting)
        if (!existing) {
          // Key expired or corrupted between SET NX and GET — retry once
          const retryResult = yield* sendCommand('SET', [
            key,
            serialized,
            'NX',
            'PX',
            String(ttlMs),
          ])
          if (retryResult === 'OK') {
            const publicLock = toPublicLock(stored)
            yield* publishLockEvent(resource, { type: 'locked', lock: publicLock })
            return { ok: true, lock: publicLock }
          }
          return { ok: false }
        }

        if (existing.connectionId === connectionId) {
          const renewed = yield* sendCommand('EVAL', [
            RENEW_LUA,
            '1',
            key,
            connectionId,
            serialized,
            String(ttlMs),
          ])
          if (Number(renewed) === 1) {
            return { ok: true, lock: toPublicLock(stored) }
          }
          return { ok: false }
        }

        const publicExisting = toPublicLock(existing)
        return { ok: false, lock: publicExisting, holder: publicExisting.holder }
      }),

    renewLock: (resource, recordId, holder, connectionId, ttlMs) =>
      Effect.gen(function* () {
        const key = keyOf(resource, recordId)
        const stored: StoredRecordLock = {
          resource,
          recordId,
          holder,
          connectionId,
          expiresAt: Date.now() + ttlMs,
        }
        const renewed = yield* sendCommand('EVAL', [
          RENEW_LUA,
          '1',
          key,
          connectionId,
          JSON.stringify(stored),
          String(ttlMs),
        ])
        if (Number(renewed) === 1) {
          yield* publishLockEvent(resource, { type: 'locked', lock: toPublicLock(stored) })
          return true
        }
        return false
      }),

    releaseLock: (resource, recordId, connectionId, holderTabId) =>
      Effect.gen(function* () {
        const key = keyOf(resource, recordId)
        const deleted = yield* sendCommand('EVAL', [RELEASE_LUA, '1', key, connectionId])
        if (Number(deleted) > 0) {
          yield* publishLockEvent(resource, {
            type: 'unlocked',
            resource,
            recordId,
            holderTabId,
          })
        }
      }),
  }
}

export function makeRedisLockStoreLayer(redis: RedisClient): Layer.Layer<LockStore> {
  return Layer.succeed(LockStore)(makeRedisLockStore(redis))
}

export function safeSend(ws: LockWebSocket, payload: Record<string, unknown>): void {
  if (ws.data.closed) {
    return
  }
  try {
    ws.send(JSON.stringify(payload))
  } catch {
    // Ignore send errors on closing socket
  }
}

export function handleWsMessage(
  ws: LockWebSocket,
  rawMessage: string | Buffer | Uint8Array,
): Effect.Effect<void, never, LockStore> {
  return Effect.gen(function* () {
    const msg = yield* parseWsMessageEffect(rawMessage)
    const store = yield* LockStore

    const dispatch = Effect.gen(function* () {
      switch (msg.type) {
        case 'subscribe': {
          ws.subscribe(pubsubChannel(msg.resource))
          const locks = yield* store.listResourceLocks(msg.resource)
          safeSend(ws, { type: 'snapshot', resource: msg.resource, locks })
          return
        }

        case 'unsubscribe': {
          ws.unsubscribe(pubsubChannel(msg.resource))
          return
        }

        case 'acquire': {
          const result = yield* store.acquireLock(
            msg.resource,
            msg.recordId,
            msg.holder,
            ws.data.connectionId,
            msg.ttlMs,
          )
          if (ws.data.closed) {
            if (result.ok) {
              yield* store.releaseLock(
                msg.resource,
                msg.recordId,
                ws.data.connectionId,
                msg.holder.tabId,
              )
            }
            return
          }
          if (result.ok) {
            ws.data.heldLocks.set(keyOf(msg.resource, msg.recordId), {
              resource: msg.resource,
              recordId: msg.recordId,
            })
          }
          safeSend(ws, { requestId: msg.requestId, ...result })
          return
        }

        case 'renew': {
          const key = keyOf(msg.resource, msg.recordId)
          if (!ws.data.heldLocks.has(key)) {
            safeSend(ws, { requestId: msg.requestId, ok: false })
            return
          }
          const ok = yield* store.renewLock(
            msg.resource,
            msg.recordId,
            msg.holder,
            ws.data.connectionId,
            msg.ttlMs,
          )
          if (!ok) {
            ws.data.heldLocks.delete(key)
          }
          safeSend(ws, { requestId: msg.requestId, ok })
          return
        }

        case 'release': {
          const key = keyOf(msg.resource, msg.recordId)
          if (!ws.data.heldLocks.has(key)) {
            return
          }
          ws.data.heldLocks.delete(key)
          yield* store.releaseLock(
            msg.resource,
            msg.recordId,
            ws.data.connectionId,
            msg.holder?.tabId,
          )
          return
        }
      }
    })

    yield* dispatch.pipe(
      Effect.catchTag('RedisLockError', () =>
        Effect.sync(() => {
          if (msg.requestId) {
            safeSend(ws, { requestId: msg.requestId, ok: false })
          }
        }),
      ),
    )
  }).pipe(
    Effect.catchTag('InvalidMessageError', (err) =>
      Effect.sync(() => {
        if (err.respondWithFailure) {
          safeSend(ws, { requestId: err.requestId, ok: false })
        }
      }),
    ),
  )
}

export function handleWsClose(ws: LockWebSocket): Effect.Effect<void, never, LockStore> {
  return Effect.gen(function* () {
    const store = yield* LockStore
    ws.data.closed = true
    const entries = Array.from(ws.data.heldLocks.values())
    ws.data.heldLocks.clear()
    for (const entry of entries) {
      yield* store.releaseLock(entry.resource, entry.recordId, ws.data.connectionId).pipe(
        Effect.catchTag('RedisLockError', () => Effect.void),
      )
    }
  })
}

async function main() {
  const config = await Effect.runPromise(LockServerConfig)
  const redis = new RedisClient(config.redisUrl)
  const redisSub = new RedisClient(config.redisUrl)
  const runtime = ManagedRuntime.make(makeRedisLockStoreLayer(redis))

  const server = Bun.serve<ClientSocketData>({
    port: config.port,
    fetch(req, srv) {
      const url = new URL(req.url)
      if (url.pathname === '/health') {
        return Response.json({ ok: true })
      }
      if (url.pathname === '/ws') {
        if (config.allowedOrigins.length > 0) {
          const origin = req.headers.get('origin') ?? ''
          if (!config.allowedOrigins.includes(origin)) {
            return new Response('Forbidden origin', { status: 403 })
          }
        }
        const upgraded = srv.upgrade(req, {
          data: {
            connectionId: crypto.randomUUID(),
            closed: false,
            heldLocks: new Map(),
          },
        })
        if (upgraded) {
          return undefined
        }
        return new Response('WebSocket upgrade failed', { status: 400 })
      }
      return new Response('Not found', { status: 404 })
    },
    websocket: {
      async message(ws, rawMessage) {
        await runtime.runPromise(handleWsMessage(ws, rawMessage))
      },
      async close(ws) {
        await runtime.runPromise(handleWsClose(ws))
      },
    },
  })

  // Bridge Redis Pub/Sub lock events into Bun's WebSocket topics for multi-instance scaling
  await redisSub.subscribe(REDIS_EVENTS_CHANNEL, (message) => {
    try {
      const { channel, payload } = JSON.parse(message) as { channel: string; payload: string }
      if (channel && payload) {
        server.publish(channel, payload)
      }
    } catch {
      // Ignore malformed pub/sub message
    }
  })

  console.log(
    `Record Lock WS server listening on ws://localhost:${config.port}/ws (Redis: ${config.redisUrl})`,
  )
}

if (import.meta.main) {
  await main()
}
