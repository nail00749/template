import { Schema } from 'effect'
import type { RecordLockInfo } from './types'

export const LockHolderSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  tabId: Schema.String,
})

export const IncomingLockSchema = Schema.Struct({
  resource: Schema.String,
  recordId: Schema.String,
  holder: LockHolderSchema,
  expiresAt: Schema.Number,
  ttlMs: Schema.optional(Schema.Number),
})

export type IncomingLock = typeof IncomingLockSchema.Type

const BroadcastMessageSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal('locked'),
    lock: IncomingLockSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal('unlocked'),
    resource: Schema.String,
    recordId: Schema.String,
    holderTabId: Schema.optional(Schema.String),
  }),
  Schema.Struct({
    kind: Schema.Literal('sync-request'),
    resource: Schema.String,
  }),
])

const WsReplyEnvelopeSchema = Schema.Struct({
  requestId: Schema.String,
  ok: Schema.optional(Schema.Boolean),
  lock: Schema.optional(IncomingLockSchema),
  holder: Schema.optional(LockHolderSchema),
})

const WsEventMessageSchema = Schema.Union([
  Schema.Struct({
    type: Schema.Literal('snapshot'),
    resource: Schema.String,
    locks: Schema.Array(IncomingLockSchema),
  }),
  Schema.Struct({
    type: Schema.Literal('locked'),
    lock: IncomingLockSchema,
  }),
  Schema.Struct({
    type: Schema.Literal('unlocked'),
    resource: Schema.String,
    recordId: Schema.String,
    holderTabId: Schema.optional(Schema.String),
  }),
])

export const decodeBroadcastMessage = Schema.decodeUnknownOption(BroadcastMessageSchema)
export const decodeWsReplyEnvelope = Schema.decodeUnknownOption(WsReplyEnvelopeSchema)
export const decodeWsEventMessage = Schema.decodeUnknownOption(WsEventMessageSchema)

export function normalizeIncomingLock(raw: IncomingLock): RecordLockInfo {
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
