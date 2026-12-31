export interface LockHolder {
  id: string
  name: string
  tabId: string
}

export interface RecordLockInfo {
  resource: string
  recordId: string
  holder: LockHolder
  expiresAt: number
}

export type RecordLockStatus = 'idle' | 'acquiring' | 'acquired' | 'locked-by-other'

export type RecordLockEvent =
  | { type: 'snapshot'; resource: string; locks: readonly RecordLockInfo[] }
  | { type: 'locked'; lock: RecordLockInfo }
  | { type: 'unlocked'; resource: string; recordId: string; holderTabId?: string }

export interface RecordLockAcquireResult {
  ok: boolean
  lock?: RecordLockInfo
  holder?: LockHolder
}

export interface RecordLockTransport {
  subscribe: (resource: string, listener: (event: RecordLockEvent) => void) => () => void
  acquire: (
    resource: string,
    recordId: string,
    holder: LockHolder,
    ttlMs: number,
  ) => Promise<RecordLockAcquireResult>
  renew: (resource: string, recordId: string, holder: LockHolder, ttlMs: number) => Promise<boolean>
  release: (resource: string, recordId: string, holder: LockHolder) => Promise<void>
  onReconnect?: (listener: () => void) => () => void
  destroy?: () => void
}

export function lockKey(resource: string, recordId: string): string {
  return `${resource}:${recordId}`
}
