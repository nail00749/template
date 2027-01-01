import { StrictMode } from 'react'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  RecordLockProvider,
  createBroadcastLockTransport,
  createRecordLockStore,
  createWebSocketLockTransport,
  useRecordLock,
  useRecordLockState,
  useResourceLocks,
} from './index'

afterEach(() => {
  cleanup()
})

describe('record-lock distributed locking', () => {
  it('acquires, blocks a second holder, and auto-acquires when released', async () => {
    const transport = createBroadcastLockTransport('test-locks-1')
    const holderA = { id: 'u1', name: 'Anna', tabId: 'tab-a' }
    const holderB = { id: 'u2', name: 'Dmitry', tabId: 'tab-b' }

    const first = await transport.acquire('template', 'rec-1', holderA, 30_000)
    expect(first.ok).toBe(true)

    const second = await transport.acquire('template', 'rec-1', holderB, 30_000)
    expect(second.ok).toBe(false)
    expect(second.holder?.name).toBe('Anna')

    // Holder B cannot release Holder A's lock
    await transport.release('template', 'rec-1', holderB)
    const stillBlocked = await transport.acquire('template', 'rec-1', holderB, 30_000)
    expect(stillBlocked.ok).toBe(false)

    // Holder A releases -> Holder B can now acquire
    await transport.release('template', 'rec-1', holderA)
    const acquiredByB = await transport.acquire('template', 'rec-1', holderB, 30_000)
    expect(acquiredByB.ok).toBe(true)

    transport.destroy?.()
  })

  it('reacts in useRecordLock and useResourceLocks when another user holds and releases a lock', async () => {
    const transport = createBroadcastLockTransport('test-locks-2')
    const remoteHolder = { id: 'u-remote', name: 'Anna Sokolova', tabId: 'remote-tab' }
    await transport.acquire('template', 'rec-42', remoteHolder, 30_000)

    function Probe() {
      const locks = useResourceLocks('template')
      const lock = useRecordLock({ resource: 'template', recordId: 'rec-42', enabled: true })
      return (
        <div>
          <span data-testid="status">{lock.status}</span>
          <span data-testid="holder">{lock.holder?.name ?? 'none'}</span>
          <span data-testid="count">{locks.size}</span>
        </div>
      )
    }

    render(
      <RecordLockProvider
        transport={transport}
        holder={{ id: 'u-local', name: 'Local User', tabId: 'local-tab' }}
      >
        <Probe />
      </RecordLockProvider>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('status').textContent).toBe('locked-by-other')
      expect(screen.getByTestId('holder').textContent).toBe('Anna Sokolova')
      expect(screen.getByTestId('count').textContent).toBe('1')
    })

    // Remote holder releases -> local tab automatically acquires the lock
    await act(async () => {
      await transport.release('template', 'rec-42', remoteHolder)
    })

    await waitFor(() => {
      expect(screen.getByTestId('status').textContent).toBe('acquired')
      expect(screen.getByTestId('holder').textContent).toBe('Local User')
    })

    transport.destroy?.()
  })

  it('keeps the acquired lock under React StrictMode with async transport', async () => {
    const inner = createBroadcastLockTransport('test-locks-strict')
    const delayedTransport = {
      ...inner,
      acquire: async (...args: Parameters<typeof inner.acquire>) => {
        await new Promise((r) => setTimeout(r, 15))
        return inner.acquire(...args)
      },
    }

    function Probe() {
      const locks = useResourceLocks('template')
      const lock = useRecordLock({ resource: 'template', recordId: 'rec-strict', enabled: true })
      return (
        <div>
          <span data-testid="strict-status">{lock.status}</span>
          <span data-testid="strict-count">{locks.size}</span>
        </div>
      )
    }

    const { unmount } = render(
      <StrictMode>
        <RecordLockProvider
          transport={delayedTransport}
          holder={{ id: 'u-local', name: 'Local User', tabId: 'strict-tab' }}
        >
          <Probe />
        </RecordLockProvider>
      </StrictMode>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('strict-status').textContent).toBe('acquired')
      expect(screen.getByTestId('strict-count').textContent).toBe('1')
    })

    // Wait past any delayed stale acquire resolution to ensure lock was not released
    await new Promise((r) => setTimeout(r, 40))
    expect(screen.getByTestId('strict-count').textContent).toBe('1')

    // Real unmount releases the lock
    unmount()
    await new Promise((r) => setTimeout(r, 20))
    const afterUnmount = await inner.acquire(
      'template',
      'rec-strict',
      { id: 'u2', name: 'Other', tabId: 'other-tab' },
      30_000,
    )
    expect(afterUnmount.ok).toBe(true)

    inner.destroy?.()
  })

  it('works via external RecordLockStore + useSyncExternalStore without useEffect', async () => {
    const transport = createBroadcastLockTransport('test-locks-external-store')
    const store = createRecordLockStore({
      transport,
      holder: { id: 'u-1', name: 'Local Editor', tabId: 'tab-ext' },
    })

    function Probe() {
      const state = useRecordLockState('template', 'rec-99')
      const locks = useResourceLocks('template')
      return (
        <div>
          <span data-testid="ext-status">{state.status}</span>
          <span data-testid="ext-count">{locks.size}</span>
        </div>
      )
    }

    render(
      <StrictMode>
        <RecordLockProvider store={store}>
          <Probe />
        </RecordLockProvider>
      </StrictMode>,
    )

    expect(screen.getByTestId('ext-status').textContent).toBe('idle')

    await act(async () => {
      await store.acquire('template', 'rec-99')
    })

    expect(screen.getByTestId('ext-status').textContent).toBe('acquired')
    expect(screen.getByTestId('ext-count').textContent).toBe('1')

    await act(async () => {
      await store.release('template', 'rec-99')
    })

    expect(screen.getByTestId('ext-status').textContent).toBe('idle')
    expect(screen.getByTestId('ext-count').textContent).toBe('0')

    store.destroy()
  })

  it('reacquires on transport reconnect and prunes expired remote locks', async () => {
    const inner = createBroadcastLockTransport('test-locks-reconnect')
    const reconnectCallbacks = new Set<() => void>()
    let acquireCalls = 0
    const trackedTransport = {
      ...inner,
      acquire: async (...args: Parameters<typeof inner.acquire>) => {
        acquireCalls += 1
        return inner.acquire(...args)
      },
      onReconnect: (cb: () => void) => {
        reconnectCallbacks.add(cb)
        return () => reconnectCallbacks.delete(cb)
      },
    }

    const store = createRecordLockStore({
      transport: trackedTransport,
      holder: { id: 'u-1', name: 'Local', tabId: 'tab-rec' },
      ttlMs: 120,
      heartbeatMs: 500,
    })

    await store.acquire('template', 'rec-r1')
    expect(acquireCalls).toBe(1)

    for (const cb of reconnectCallbacks) {
      cb()
    }
    await new Promise((r) => setTimeout(r, 20))
    expect(acquireCalls).toBe(2)

    // Remote lock with short expiry is pruned automatically
    await inner.acquire('template', 'rec-exp', { id: 'u-2', name: 'Anna', tabId: 'tab-anna' }, 60)
    expect(store.getResourceSnapshot('template').has('rec-exp')).toBe(true)

    await new Promise((r) => setTimeout(r, 120))
    expect(store.getResourceSnapshot('template').has('rec-exp')).toBe(false)

    // setHolder preserves tabId and updates holder name in active locks
    await store.acquire('template', 'rec-holder')
    store.setHolder({ id: 'u-real', name: 'Иван Петров' })
    expect(store.holder.tabId).toBe('tab-rec')
    expect(store.getRecordSnapshot('template', 'rec-holder').holder?.name).toBe('Иван Петров')

    // releaseAll clears local state and notifies subscribers immediately
    store.releaseAll()
    expect(store.getRecordSnapshot('template', 'rec-holder').status).toBe('idle')
    expect(store.getResourceSnapshot('template').has('rec-holder')).toBe(false)

    store.destroy()
  })

  it('notifies reconnect listeners on first ws.onopen and never resurrects after destroy()', () => {
    const instances: FakeWebSocket[] = []
    class FakeWebSocket {
      static readonly CONNECTING = 0
      static readonly OPEN = 1
      static readonly CLOSING = 2
      static readonly CLOSED = 3

      readyState = FakeWebSocket.CONNECTING
      onopen: (() => void) | null = null
      onmessage: ((event: MessageEvent<string>) => void) | null = null
      onclose: (() => void) | null = null
      sent: string[] = []

      constructor(readonly url: string) {
        instances.push(this)
      }

      send(data: string) {
        this.sent.push(data)
      }

      addEventListener() {}
      removeEventListener() {}

      close() {
        this.readyState = FakeWebSocket.CLOSED
        this.onclose?.()
      }

      triggerOpen() {
        this.readyState = FakeWebSocket.OPEN
        this.onopen?.()
      }
    }

    const originalWs = globalThis.WebSocket
    globalThis.WebSocket = FakeWebSocket as unknown as typeof WebSocket

    try {
      const transport = createWebSocketLockTransport('ws://localhost:4100/locks')
      const onReconnect = vi.fn()
      transport.onReconnect?.(onReconnect)

      const unsub = transport.subscribe('template', () => {})
      expect(instances).toHaveLength(1)

      instances[0]?.triggerOpen()
      expect(onReconnect).toHaveBeenCalledTimes(1)

      transport.destroy?.()
      unsub()

      // Subsequent subscribe must not open a new WebSocket after destroy()
      transport.subscribe('template', () => {})
      expect(instances).toHaveLength(1)
    } finally {
      globalThis.WebSocket = originalWs
    }
  })
})
