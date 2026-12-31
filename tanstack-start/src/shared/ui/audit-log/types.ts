import type { Instant } from '@/shared/lib/temporal'

export type AuditAction =
  | 'created'
  | 'updated'
  | 'deleted'
  | 'locked'
  | 'unlocked'
  | 'status-changed'
  | 'commented'
  | 'custom'

export interface AuditFieldChange {
  field: string
  label?: string
  before?: string | number | boolean | null
  after?: string | number | boolean | null
}

export interface AuditActor {
  id?: string
  name: string
  role?: string
}

export interface AuditLogEntry {
  id: string
  action: AuditAction
  actor: AuditActor
  timestamp: Instant | Date | string | number
  summary?: string
  changes?: readonly AuditFieldChange[]
  meta?: Record<string, string | number>
}

export interface AuditLogPage {
  items: readonly AuditLogEntry[]
  nextCursor?: string | null
  total?: number
}

export interface AuditLogQuery {
  cursor?: string | null
  action?: AuditAction | 'all'
}

export type AuditLogLoader = (query: AuditLogQuery) => Promise<AuditLogPage>
