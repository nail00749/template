import { RedisClient } from 'bun'

interface LockHolder {
  id: string
  name: string
  tabId: string
}

interface RecordLockInfo {
  resource: string
  recordId: string
  holder: LockHolder
  expiresAt: number
  ttlMs?: number
}

interface StoredRecordLock extends RecordLockInfo {
  connectionId: string
}

interface ClientSocketData {
  connectionId: string
  closed: boolean
  heldLocks: Map<string, { resource: string; recordId: string }>
}

const PORT = Number(process.env.LOCK_SERVER_PORT ?? 4100)
const REDIS_URL = process.env.REDIS_URL ?? 'redis://127.0.0.1:6379'
const DEFAULT_TTL_MS = 30_000
const MIN_TTL_MS = 1_000
const MAX_TTL_MS = 120_000
const ALLOWED_ORIGINS = (process.env.LOCK_ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean)

const SAFE_SEGMENT_RE = /^[a-zA-Z0-9._-]{1,128}$/

const redis = new RedisClient(REDIS_URL)
const redisSub = new RedisClient(REDIS_URL)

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

const keyOf = (resource: string, recordId: string) => `lock:${resource}:${recordId}`
const pubsubChannel = (resource: string) => `locks:${resource}`
const REDIS_EVENTS_CHANNEL = 'locks:events'

function isValidSegment(value: unknown): value is string {
  return typeof value === 'string' && SAFE_SEGMENT_RE.test(value)
}

function clampTtlMs(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) {
    return DEFAULT_TTL_MS
  }
  return Math.min(Math.max(Math.trunc(raw), MIN_TTL_MS), MAX_TTL_MS)
}

function sanitizeHolder(raw: unknown): LockHolder | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }
  const obj = raw as Record<string, unknown>
  if (
    typeof obj.id !== 'string' ||
    typeof obj.name !== 'string' ||
    typeof obj.tabId !== 'string' ||
    !obj.id.trim() ||
    !obj.name.trim() ||
    !obj.tabId.trim()
  ) {
    return null
  }
  return {
    id: obj.id.slice(0, 128),
    name: obj.name.slice(0, 128),
    tabId: obj.tabId.slice(0, 128),
  }
}

function toPublicLock(stored: StoredRecordLock): RecordLockInfo {
  return {
    resource: stored.resource,
    recordId: stored.recordId,
    holder: stored.holder,
    expiresAt: stored.expiresAt,
    ttlMs: Math.max(0, stored.expiresAt - Date.now()),
  }
}

function safeParseStoredLock(raw: string | null): StoredRecordLock | null {
  if (!raw) {
    return null
  }
  try {
    const parsed = JSON.parse(raw) as Partial<StoredRecordLock>
    if (
      typeof parsed.resource === 'string' &&
      typeof parsed.recordId === 'string' &&
      typeof parsed.expiresAt === 'number' &&
      typeof parsed.connectionId === 'string' &&
      parsed.holder &&
      typeof parsed.holder.tabId === 'string'
    ) {
      return parsed as StoredRecordLock
    }
  } catch {
    // Ignore malformed entry
  }
  return null
}

async function publishLockEvent(resource: string, event: Record<string, unknown>): Promise<void> {
  await redis.send('PUBLISH', [
    REDIS_EVENTS_CHANNEL,
    JSON.stringify({
      channel: pubsubChannel(resource),
      payload: JSON.stringify(event),
    }),
  ])
}

async function scanResourceKeys(resource: string): Promise<string[]> {
  const pattern = `lock:${resource}:*`
  const keys: string[] = []
  let cursor = '0'

  do {
    const reply = (await redis.send('SCAN', [cursor, 'MATCH', pattern, 'COUNT', '100'])) as [
      string,
      string[],
    ]
    if (!Array.isArray(reply) || reply.length < 2) {
      break
    }
    cursor = String(reply[0])
    if (Array.isArray(reply[1])) {
      keys.push(...reply[1])
    }
  } while (cursor !== '0')

  return keys
}

async function listResourceLocks(resource: string): Promise<RecordLockInfo[]> {
  const keys = await scanResourceKeys(resource)
  if (keys.length === 0) {
    return []
  }
  const values = (await redis.send('MGET', keys)) as Array<string | null>
  const now = Date.now()
  const result: RecordLockInfo[] = []
  for (const raw of values) {
    const parsed = safeParseStoredLock(raw)
    if (parsed && parsed.expiresAt > now) {
      result.push(toPublicLock(parsed))
    }
  }
  return result
}

async function acquireLock(
  resource: string,
  recordId: string,
  holder: LockHolder,
  connectionId: string,
  ttlMs: number,
): Promise<{ ok: boolean; lock?: RecordLockInfo; holder?: LockHolder }> {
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
  const setResult = await redis.send('SET', [key, serialized, 'NX', 'PX', String(ttlMs)])
  if (setResult === 'OK') {
    const publicLock = toPublicLock(stored)
    await publishLockEvent(resource, { type: 'locked', lock: publicLock })
    return { ok: true, lock: publicLock }
  }

  // Already locked — inspect owner; renew only if held by the same connection
  const rawExisting = (await redis.send('GET', [key])) as string | null
  const existing = safeParseStoredLock(rawExisting)
  if (!existing) {
    // Key expired or corrupted between SET NX and GET — retry once
    const retryResult = await redis.send('SET', [key, serialized, 'NX', 'PX', String(ttlMs)])
    if (retryResult === 'OK') {
      const publicLock = toPublicLock(stored)
      await publishLockEvent(resource, { type: 'locked', lock: publicLock })
      return { ok: true, lock: publicLock }
    }
    return { ok: false }
  }

  if (existing.connectionId === connectionId) {
    const renewed = await redis.send('EVAL', [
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
}

async function renewLock(
  resource: string,
  recordId: string,
  holder: LockHolder,
  connectionId: string,
  ttlMs: number,
): Promise<boolean> {
  const key = keyOf(resource, recordId)
  const stored: StoredRecordLock = {
    resource,
    recordId,
    holder,
    connectionId,
    expiresAt: Date.now() + ttlMs,
  }
  const renewed = await redis.send('EVAL', [
    RENEW_LUA,
    '1',
    key,
    connectionId,
    JSON.stringify(stored),
    String(ttlMs),
  ])
  if (Number(renewed) === 1) {
    await publishLockEvent(resource, { type: 'locked', lock: toPublicLock(stored) })
    return true
  }
  return false
}

async function releaseLock(
  resource: string,
  recordId: string,
  connectionId: string,
  holderTabId?: string,
): Promise<void> {
  const key = keyOf(resource, recordId)
  const deleted = await redis.send('EVAL', [RELEASE_LUA, '1', key, connectionId])
  if (Number(deleted) > 0) {
    await publishLockEvent(resource, {
      type: 'unlocked',
      resource,
      recordId,
      holderTabId,
    })
  }
}

function safeSend(ws: Bun.ServerWebSocket<ClientSocketData>, payload: Record<string, unknown>) {
  if (ws.data.closed) {
    return
  }
  try {
    ws.send(JSON.stringify(payload))
  } catch {
    // Ignore send errors on closing socket
  }
}

const server = Bun.serve<ClientSocketData>({
  port: PORT,
  fetch(req, srv) {
    const url = new URL(req.url)
    if (url.pathname === '/health') {
      return Response.json({ ok: true })
    }
    if (url.pathname === '/ws') {
      if (ALLOWED_ORIGINS.length > 0) {
        const origin = req.headers.get('origin') ?? ''
        if (!ALLOWED_ORIGINS.includes(origin)) {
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
      let msg: Record<string, unknown>
      try {
        msg = JSON.parse(String(rawMessage)) as Record<string, unknown>
      } catch {
        return
      }

      const type = msg.type
      const resource = isValidSegment(msg.resource) ? msg.resource : ''
      const recordId = isValidSegment(msg.recordId) ? msg.recordId : ''
      const requestId = typeof msg.requestId === 'string' ? msg.requestId : undefined
      const ttlMs = clampTtlMs(msg.ttlMs)

      if ((type === 'acquire' || type === 'renew') && (!resource || !recordId)) {
        if (requestId) {
          safeSend(ws, { requestId, ok: false })
        }
        return
      }

      try {
        if (type === 'subscribe' && resource) {
          ws.subscribe(pubsubChannel(resource))
          const locks = await listResourceLocks(resource)
          safeSend(ws, { type: 'snapshot', resource, locks })
          return
        }

        if (type === 'unsubscribe' && resource) {
          ws.unsubscribe(pubsubChannel(resource))
          return
        }

        if (type === 'acquire' && resource && recordId) {
          const holder = sanitizeHolder(msg.holder)
          if (!holder) {
            safeSend(ws, { requestId, ok: false })
            return
          }
          const result = await acquireLock(resource, recordId, holder, ws.data.connectionId, ttlMs)
          if (ws.data.closed) {
            if (result.ok) {
              await releaseLock(resource, recordId, ws.data.connectionId, holder.tabId)
            }
            return
          }
          if (result.ok) {
            ws.data.heldLocks.set(keyOf(resource, recordId), { resource, recordId })
          }
          safeSend(ws, { requestId, ...result })
          return
        }

        if (type === 'renew' && resource && recordId) {
          const holder = sanitizeHolder(msg.holder)
          const key = keyOf(resource, recordId)
          if (!holder || !ws.data.heldLocks.has(key)) {
            safeSend(ws, { requestId, ok: false })
            return
          }
          const ok = await renewLock(resource, recordId, holder, ws.data.connectionId, ttlMs)
          if (!ok) {
            ws.data.heldLocks.delete(key)
          }
          safeSend(ws, { requestId, ok })
          return
        }

        if (type === 'release' && resource && recordId) {
          const key = keyOf(resource, recordId)
          if (!ws.data.heldLocks.has(key)) {
            return
          }
          const holder = sanitizeHolder(msg.holder)
          ws.data.heldLocks.delete(key)
          await releaseLock(resource, recordId, ws.data.connectionId, holder?.tabId)
        }
      } catch {
        if (requestId) {
          safeSend(ws, { requestId, ok: false })
        }
      }
    },

    async close(ws) {
      ws.data.closed = true
      const entries = Array.from(ws.data.heldLocks.values())
      ws.data.heldLocks.clear()
      for (const entry of entries) {
        await releaseLock(entry.resource, entry.recordId, ws.data.connectionId)
      }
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

console.log(`Record Lock WS server listening on ws://localhost:${PORT}/ws (Redis: ${REDIS_URL})`)
