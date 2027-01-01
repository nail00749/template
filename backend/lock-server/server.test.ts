import type { RedisClient } from 'bun'
import { describe, expect, test } from 'bun:test'
import { ConfigProvider, Effect, Layer, ManagedRuntime, Result } from 'effect'
import {
  clampTtlMs,
  DEFAULT_TTL_MS,
  handleWsClose,
  handleWsMessage,
  keyOf,
  LockServerConfig,
  LockStore,
  makeRedisLockStore,
  MAX_TTL_MS,
  MIN_TTL_MS,
  parseWsMessageEffect,
  pubsubChannel,
  REDIS_EVENTS_CHANNEL,
  RedisLockError,
  sanitizeHolder,
  toPublicLock,
  type ClientSocketData,
  type LockHolder,
  type LockStoreService,
  type LockWebSocket,
  type StoredRecordLock,
} from './server'

function createInMemoryLockStore(options?: { failNext?: boolean }): {
  layer: Layer.Layer<LockStore>
  locks: Map<string, StoredRecordLock>
  events: Array<{ resource: string; event: Record<string, unknown> }>
} {
  const locks = new Map<string, StoredRecordLock>()
  const events: Array<{ resource: string; event: Record<string, unknown> }> = []
  let shouldFail = options?.failNext ?? false

  const failIfNeeded = (): Effect.Effect<void, RedisLockError> => {
    if (shouldFail) {
      shouldFail = false
      return Effect.fail(new RedisLockError({ message: 'Simulated Redis failure' }))
    }
    return Effect.void
  }

  const service: LockStoreService = {
    listResourceLocks: (resource) =>
      Effect.gen(function* () {
        yield* failIfNeeded()
        const now = Date.now()
        const result = []
        for (const [key, stored] of locks.entries()) {
          if (stored.expiresAt <= now) {
            locks.delete(key)
            continue
          }
          if (stored.resource === resource) {
            result.push(toPublicLock(stored))
          }
        }
        return result
      }),

    acquireLock: (resource, recordId, holder, connectionId, ttlMs) =>
      Effect.gen(function* () {
        yield* failIfNeeded()
        const key = keyOf(resource, recordId)
        const now = Date.now()
        const existing = locks.get(key)
        if (existing && existing.expiresAt > now) {
          if (existing.connectionId === connectionId) {
            const updated: StoredRecordLock = {
              resource,
              recordId,
              holder,
              connectionId,
              expiresAt: now + ttlMs,
            }
            locks.set(key, updated)
            return { ok: true, lock: toPublicLock(updated) }
          }
          const publicExisting = toPublicLock(existing)
          return { ok: false, lock: publicExisting, holder: publicExisting.holder }
        }

        const stored: StoredRecordLock = {
          resource,
          recordId,
          holder,
          connectionId,
          expiresAt: now + ttlMs,
        }
        locks.set(key, stored)
        const publicLock = toPublicLock(stored)
        events.push({ resource, event: { type: 'locked', lock: publicLock } })
        return { ok: true, lock: publicLock }
      }),

    renewLock: (resource, recordId, holder, connectionId, ttlMs) =>
      Effect.gen(function* () {
        yield* failIfNeeded()
        const key = keyOf(resource, recordId)
        const now = Date.now()
        const existing = locks.get(key)
        if (!existing || existing.expiresAt <= now || existing.connectionId !== connectionId) {
          return false
        }
        const updated: StoredRecordLock = {
          resource,
          recordId,
          holder,
          connectionId,
          expiresAt: now + ttlMs,
        }
        locks.set(key, updated)
        events.push({ resource, event: { type: 'locked', lock: toPublicLock(updated) } })
        return true
      }),

    releaseLock: (resource, recordId, connectionId, holderTabId) =>
      Effect.gen(function* () {
        yield* failIfNeeded()
        const key = keyOf(resource, recordId)
        const existing = locks.get(key)
        if (existing && existing.connectionId === connectionId) {
          locks.delete(key)
          events.push({
            resource,
            event: { type: 'unlocked', resource, recordId, holderTabId },
          })
        }
      }),
  }

  return {
    layer: Layer.succeed(LockStore)(service),
    locks,
    events,
  }
}

interface MockSocket extends LockWebSocket {
  sent: Array<Record<string, unknown>>
  subscriptions: Set<string>
}

function createMockSocket(connectionId: string): MockSocket {
  const sent: Array<Record<string, unknown>> = []
  const subscriptions = new Set<string>()
  const data: ClientSocketData = {
    connectionId,
    closed: false,
    heldLocks: new Map(),
  }

  return {
    data,
    sent,
    subscriptions,
    send(payload: string) {
      sent.push(JSON.parse(payload) as Record<string, unknown>)
    },
    subscribe(topic: string) {
      subscriptions.add(topic)
    },
    unsubscribe(topic: string) {
      subscriptions.delete(topic)
    },
  }
}

const holderA: LockHolder = { id: 'user-1', name: 'Alice', tabId: 'tab-a' }
const holderB: LockHolder = { id: 'user-2', name: 'Bob', tabId: 'tab-b' }

describe('lock-server config and schemas', () => {
  test('reads LockServerConfig defaults and overrides via Effect Config', async () => {
    const defaults = await Effect.runPromise(
      LockServerConfig.parse(ConfigProvider.fromUnknown({})),
    )
    expect(defaults).toEqual({
      port: 4100,
      redisUrl: 'redis://127.0.0.1:6379',
      allowedOrigins: [],
    })

    const custom = await Effect.runPromise(
      LockServerConfig.parse(
        ConfigProvider.fromUnknown({
          LOCK_SERVER_PORT: '4200',
          REDIS_URL: 'redis://redis.internal:6380',
          LOCK_ALLOWED_ORIGINS: ' https://app.example.com , http://localhost:3000 , ',
        }),
      ),
    )
    expect(custom).toEqual({
      port: 4200,
      redisUrl: 'redis://redis.internal:6380',
      allowedOrigins: ['https://app.example.com', 'http://localhost:3000'],
    })
  })

  test('clamps TTL values to [MIN_TTL_MS, MAX_TTL_MS] with DEFAULT_TTL_MS fallback', () => {
    expect(clampTtlMs(undefined)).toBe(DEFAULT_TTL_MS)
    expect(clampTtlMs('30000')).toBe(DEFAULT_TTL_MS)
    expect(clampTtlMs(Number.NaN)).toBe(DEFAULT_TTL_MS)
    expect(clampTtlMs(Number.POSITIVE_INFINITY)).toBe(DEFAULT_TTL_MS)
    expect(clampTtlMs(0)).toBe(DEFAULT_TTL_MS)
    expect(clampTtlMs(-500)).toBe(DEFAULT_TTL_MS)
    expect(clampTtlMs(100)).toBe(MIN_TTL_MS)
    expect(clampTtlMs(5_432.9)).toBe(5_432)
    expect(clampTtlMs(999_999)).toBe(MAX_TTL_MS)
  })

  test('validates WS messages and slices holder strings to 128 characters', async () => {
    const longId = 'a'.repeat(200)
    const longName = 'b'.repeat(160)
    const longTab = 'c'.repeat(140)

    const sanitized = sanitizeHolder({ id: longId, name: longName, tabId: longTab })
    expect(sanitized).toEqual({
      id: 'a'.repeat(128),
      name: 'b'.repeat(128),
      tabId: 'c'.repeat(128),
    })
    expect(sanitizeHolder({ id: '   ', name: 'Alice', tabId: 'tab-1' })).toBeNull()

    const parsed = await Effect.runPromise(
      parseWsMessageEffect(
        JSON.stringify({
          type: 'acquire',
          resource: 'orders',
          recordId: 'ord-42',
          holder: { id: longId, name: longName, tabId: longTab },
          ttlMs: 500_000,
          requestId: 'req-1',
        }),
      ),
    )
    expect(parsed).toEqual({
      type: 'acquire',
      resource: 'orders',
      recordId: 'ord-42',
      holder: {
        id: 'a'.repeat(128),
        name: 'b'.repeat(128),
        tabId: 'c'.repeat(128),
      },
      ttlMs: MAX_TTL_MS,
      requestId: 'req-1',
    })

    const badJson = await Effect.runPromise(Effect.result(parseWsMessageEffect('{not-json')))
    expect(Result.isFailure(badJson)).toBe(true)

    const badSegment = await Effect.runPromise(
      Effect.result(
        parseWsMessageEffect(
          JSON.stringify({
            type: 'acquire',
            resource: '../evil',
            recordId: 'ord-1',
            holder: holderA,
            requestId: 'req-bad',
          }),
        ),
      ),
    )
    expect(Result.isFailure(badSegment)).toBe(true)
    if (Result.isFailure(badSegment)) {
      expect(badSegment.failure._tag).toBe('InvalidMessageError')
      expect(badSegment.failure.requestId).toBe('req-bad')
      expect(badSegment.failure.respondWithFailure).toBe(true)
    }

    const nonStringRequestId = await Effect.runPromise(
      parseWsMessageEffect(
        JSON.stringify({
          type: 'acquire',
          resource: 'orders',
          recordId: 'ord-99',
          holder: holderA,
          requestId: 12345,
        }),
      ),
    )
    expect(nonStringRequestId).toEqual({
      type: 'acquire',
      resource: 'orders',
      recordId: 'ord-99',
      holder: holderA,
      ttlMs: DEFAULT_TTL_MS,
      requestId: undefined,
    })
  })
})

describe('lock-server WebSocket handlers', () => {
  test('handles subscribe, acquire, contention, renew, release, and unsubscribe', async () => {
    const store = createInMemoryLockStore()
    const runtime = ManagedRuntime.make(store.layer)

    try {
      const wsA = createMockSocket('conn-a')
      const wsB = createMockSocket('conn-b')

      // Subscribe returns empty snapshot
      await runtime.runPromise(
        handleWsMessage(wsA, JSON.stringify({ type: 'subscribe', resource: 'invoices' })),
      )
      expect(wsA.subscriptions.has(pubsubChannel('invoices'))).toBe(true)
      expect(wsA.sent.at(-1)).toEqual({ type: 'snapshot', resource: 'invoices', locks: [] })

      // Connection A acquires lock with clamped TTL
      await runtime.runPromise(
        handleWsMessage(
          wsA,
          JSON.stringify({
            type: 'acquire',
            resource: 'invoices',
            recordId: 'inv-1',
            holder: holderA,
            ttlMs: 100, // clamped to MIN_TTL_MS
            requestId: 'req-a1',
          }),
        ),
      )
      const acqA = wsA.sent.at(-1)!
      expect(acqA.requestId).toBe('req-a1')
      expect(acqA.ok).toBe(true)
      expect(wsA.data.heldLocks.has(keyOf('invoices', 'inv-1'))).toBe(true)
      const storedLock = store.locks.get(keyOf('invoices', 'inv-1'))!
      expect(storedLock.expiresAt - Date.now()).toBeLessThanOrEqual(MIN_TTL_MS)

      // Connection B cannot acquire the same lock and receives holder info
      await runtime.runPromise(
        handleWsMessage(
          wsB,
          JSON.stringify({
            type: 'acquire',
            resource: 'invoices',
            recordId: 'inv-1',
            holder: holderB,
            requestId: 'req-b1',
          }),
        ),
      )
      const acqB = wsB.sent.at(-1)!
      expect(acqB.requestId).toBe('req-b1')
      expect(acqB.ok).toBe(false)
      expect(acqB.holder).toEqual(holderA)
      expect(wsB.data.heldLocks.size).toBe(0)

      // Connection B cannot renew a lock it does not hold
      await runtime.runPromise(
        handleWsMessage(
          wsB,
          JSON.stringify({
            type: 'renew',
            resource: 'invoices',
            recordId: 'inv-1',
            holder: holderB,
            requestId: 'req-b2',
          }),
        ),
      )
      expect(wsB.sent.at(-1)).toEqual({ requestId: 'req-b2', ok: false })

      // Connection A renews its held lock
      await runtime.runPromise(
        handleWsMessage(
          wsA,
          JSON.stringify({
            type: 'renew',
            resource: 'invoices',
            recordId: 'inv-1',
            holder: holderA,
            ttlMs: 15_000,
            requestId: 'req-a2',
          }),
        ),
      )
      expect(wsA.sent.at(-1)).toEqual({ requestId: 'req-a2', ok: true })

      // Connection B subscribes and sees the active lock in snapshot
      await runtime.runPromise(
        handleWsMessage(wsB, JSON.stringify({ type: 'subscribe', resource: 'invoices' })),
      )
      const snapshotB = wsB.sent.at(-1)!
      expect(snapshotB.type).toBe('snapshot')
      expect(snapshotB.locks).toHaveLength(1)

      // Connection A releases the lock
      await runtime.runPromise(
        handleWsMessage(
          wsA,
          JSON.stringify({
            type: 'release',
            resource: 'invoices',
            recordId: 'inv-1',
            holder: holderA,
          }),
        ),
      )
      expect(wsA.data.heldLocks.size).toBe(0)
      expect(store.locks.size).toBe(0)

      // Unsubscribe removes subscription
      await runtime.runPromise(
        handleWsMessage(wsA, JSON.stringify({ type: 'unsubscribe', resource: 'invoices' })),
      )
      expect(wsA.subscriptions.has(pubsubChannel('invoices'))).toBe(false)
    } finally {
      await runtime.dispose()
    }
  })

  test('responds with ok: false on invalid acquire/renew messages and Redis errors', async () => {
    const store = createInMemoryLockStore({ failNext: true })
    const runtime = ManagedRuntime.make(store.layer)

    try {
      const ws = createMockSocket('conn-err')

      // Invalid JSON is ignored silently
      await runtime.runPromise(handleWsMessage(ws, 'not-json'))
      expect(ws.sent).toHaveLength(0)

      // Invalid segment on acquire with requestId returns ok: false
      await runtime.runPromise(
        handleWsMessage(
          ws,
          JSON.stringify({
            type: 'acquire',
            resource: 'bad/resource',
            recordId: 'rec-1',
            holder: holderA,
            requestId: 'req-invalid-seg',
          }),
        ),
      )
      expect(ws.sent.at(-1)).toEqual({ requestId: 'req-invalid-seg', ok: false })

      // Invalid holder on acquire returns ok: false
      await runtime.runPromise(
        handleWsMessage(
          ws,
          JSON.stringify({
            type: 'acquire',
            resource: 'orders',
            recordId: 'rec-1',
            holder: { id: '', name: 'Alice', tabId: 'tab-1' },
            requestId: 'req-invalid-holder',
          }),
        ),
      )
      expect(ws.sent.at(-1)).toEqual({ requestId: 'req-invalid-holder', ok: false })

      // Simulated Redis failure on valid acquire returns ok: false
      await runtime.runPromise(
        handleWsMessage(
          ws,
          JSON.stringify({
            type: 'acquire',
            resource: 'orders',
            recordId: 'rec-1',
            holder: holderA,
            requestId: 'req-redis-err',
          }),
        ),
      )
      expect(ws.sent.at(-1)).toEqual({ requestId: 'req-redis-err', ok: false })
    } finally {
      await runtime.dispose()
    }
  })

  test('releases all held locks on connection close without affecting other connections', async () => {
    const store = createInMemoryLockStore()
    const runtime = ManagedRuntime.make(store.layer)

    try {
      const wsA = createMockSocket('conn-a')
      const wsB = createMockSocket('conn-b')

      await runtime.runPromise(
        handleWsMessage(
          wsA,
          JSON.stringify({
            type: 'acquire',
            resource: 'orders',
            recordId: 'ord-1',
            holder: holderA,
            requestId: 'r1',
          }),
        ),
      )
      await runtime.runPromise(
        handleWsMessage(
          wsA,
          JSON.stringify({
            type: 'acquire',
            resource: 'orders',
            recordId: 'ord-2',
            holder: holderA,
            requestId: 'r2',
          }),
        ),
      )
      await runtime.runPromise(
        handleWsMessage(
          wsB,
          JSON.stringify({
            type: 'acquire',
            resource: 'orders',
            recordId: 'ord-3',
            holder: holderB,
            requestId: 'r3',
          }),
        ),
      )

      expect(store.locks.size).toBe(3)

      await runtime.runPromise(handleWsClose(wsA))

      expect(wsA.data.closed).toBe(true)
      expect(wsA.data.heldLocks.size).toBe(0)
      expect(store.locks.has(keyOf('orders', 'ord-1'))).toBe(false)
      expect(store.locks.has(keyOf('orders', 'ord-2'))).toBe(false)
      expect(store.locks.has(keyOf('orders', 'ord-3'))).toBe(true)
    } finally {
      await runtime.dispose()
    }
  })
})

describe('makeRedisLockStore', () => {
  function createFakeRedis(handler: (command: string, args: string[]) => Promise<unknown>) {
    const calls: Array<{ command: string; args: string[] }> = []
    const redis = {
      send: (command: string, args: string[]) => {
        calls.push({ command, args })
        return handler(command, args)
      },
    } as unknown as RedisClient
    return { redis, calls }
  }

  test('acquires lock via SET NX PX and publishes locked event', async () => {
    const { redis, calls } = createFakeRedis(async (command) => {
      if (command === 'SET') return 'OK'
      if (command === 'PUBLISH') return 1
      throw new Error(`Unexpected command: ${command}`)
    })
    const store = makeRedisLockStore(redis)

    const result = await Effect.runPromise(
      store.acquireLock('orders', 'ord-1', holderA, 'conn-a', 15_000),
    )

    expect(result.ok).toBe(true)
    expect(result.lock?.resource).toBe('orders')
    expect(result.lock?.recordId).toBe('ord-1')
    expect(result.lock?.holder).toEqual(holderA)

    expect(calls).toHaveLength(2)
    expect(calls[0]!.command).toBe('SET')
    expect(calls[0]!.args[0]).toBe(keyOf('orders', 'ord-1'))
    expect(calls[0]!.args.slice(2)).toEqual(['NX', 'PX', '15000'])

    expect(calls[1]!.command).toBe('PUBLISH')
    expect(calls[1]!.args[0]).toBe(REDIS_EVENTS_CHANNEL)
    const published = JSON.parse(calls[1]!.args[1]!) as { channel: string; payload: string }
    expect(published.channel).toBe(pubsubChannel('orders'))
    expect(JSON.parse(published.payload)).toMatchObject({
      type: 'locked',
      lock: { resource: 'orders', recordId: 'ord-1', holder: holderA },
    })
  })

  test('retries SET NX PX once when existing key expired between SET and GET', async () => {
    let setAttempts = 0
    const { redis, calls } = createFakeRedis(async (command) => {
      if (command === 'SET') {
        setAttempts += 1
        return setAttempts === 1 ? null : 'OK'
      }
      if (command === 'GET') return null
      if (command === 'PUBLISH') return 1
      throw new Error(`Unexpected command: ${command}`)
    })
    const store = makeRedisLockStore(redis)

    const result = await Effect.runPromise(
      store.acquireLock('orders', 'ord-2', holderA, 'conn-a', 10_000),
    )

    expect(result.ok).toBe(true)
    expect(calls.map((c) => c.command)).toEqual(['SET', 'GET', 'SET', 'PUBLISH'])
    expect(calls[2]!.args.slice(2)).toEqual(['NX', 'PX', '10000'])
  })

  test('renews lock via EVAL RENEW_LUA and publishes locked event', async () => {
    const { redis, calls } = createFakeRedis(async (command) => {
      if (command === 'EVAL') return 1
      if (command === 'PUBLISH') return 1
      throw new Error(`Unexpected command: ${command}`)
    })
    const store = makeRedisLockStore(redis)

    const renewed = await Effect.runPromise(
      store.renewLock('invoices', 'inv-7', holderA, 'conn-a', 20_000),
    )

    expect(renewed).toBe(true)
    expect(calls).toHaveLength(2)
    expect(calls[0]!.command).toBe('EVAL')
    expect(calls[0]!.args[0]).toContain("redis.call('SET', KEYS[1], ARGV[2], 'PX'")
    expect(calls[0]!.args[1]).toBe('1')
    expect(calls[0]!.args[2]).toBe(keyOf('invoices', 'inv-7'))
    expect(calls[0]!.args[3]).toBe('conn-a')
    expect(calls[0]!.args[5]).toBe('20000')

    expect(calls[1]!.command).toBe('PUBLISH')
    expect(calls[1]!.args[0]).toBe(REDIS_EVENTS_CHANNEL)
    const published = JSON.parse(calls[1]!.args[1]!) as { channel: string; payload: string }
    expect(published.channel).toBe(pubsubChannel('invoices'))
    expect(JSON.parse(published.payload)).toMatchObject({
      type: 'locked',
      lock: { resource: 'invoices', recordId: 'inv-7', holder: holderA },
    })
  })

  test('releases lock via EVAL RELEASE_LUA and publishes unlocked event', async () => {
    const { redis, calls } = createFakeRedis(async (command) => {
      if (command === 'EVAL') return 1
      if (command === 'PUBLISH') return 1
      throw new Error(`Unexpected command: ${command}`)
    })
    const store = makeRedisLockStore(redis)

    await Effect.runPromise(store.releaseLock('invoices', 'inv-7', 'conn-a', holderA.tabId))

    expect(calls).toHaveLength(2)
    expect(calls[0]!.command).toBe('EVAL')
    expect(calls[0]!.args[0]).toContain("redis.call('DEL', KEYS[1])")
    expect(calls[0]!.args.slice(1)).toEqual(['1', keyOf('invoices', 'inv-7'), 'conn-a'])

    expect(calls[1]!.command).toBe('PUBLISH')
    expect(calls[1]!.args[0]).toBe(REDIS_EVENTS_CHANNEL)
    const published = JSON.parse(calls[1]!.args[1]!) as { channel: string; payload: string }
    expect(published.channel).toBe(pubsubChannel('invoices'))
    expect(JSON.parse(published.payload)).toEqual({
      type: 'unlocked',
      resource: 'invoices',
      recordId: 'inv-7',
      holderTabId: holderA.tabId,
    })
  })

  test('wraps Redis client failures in RedisLockError', async () => {
    const { redis } = createFakeRedis(async () => {
      throw new Error('ECONNREFUSED')
    })
    const store = makeRedisLockStore(redis)

    const outcome = await Effect.runPromise(
      Effect.result(store.acquireLock('orders', 'ord-err', holderA, 'conn-a', 10_000)),
    )

    expect(Result.isFailure(outcome)).toBe(true)
    if (Result.isFailure(outcome)) {
      expect(outcome.failure).toBeInstanceOf(RedisLockError)
      expect(outcome.failure._tag).toBe('RedisLockError')
      expect(outcome.failure.message).toContain('Redis SET failed: ECONNREFUSED')
    }
  })
})
