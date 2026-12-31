import { renderHook } from '@testing-library/react'
import { IntlayerProvider } from 'react-intlayer'
import { describe, expect, it, vi } from 'vitest'
import { useUnsavedChangesGuard } from './use-unsaved-changes-guard'

const useBlockerMock = vi.hoisted(() =>
  vi.fn((opts: unknown) => ({ status: 'idle', receivedOptions: opts })),
)

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  useBlocker: useBlockerMock,
}))

function wrapper({ children }: { children: React.ReactNode }) {
  return (
    <IntlayerProvider
      locale="ru"
      isCookieEnabled={false}
    >
      {children}
    </IntlayerProvider>
  )
}

describe('useUnsavedChangesGuard', () => {
  it('disables blocker when clean and enables beforeUnload when dirty', () => {
    useBlockerMock.mockClear()

    renderHook(() => useUnsavedChangesGuard({ when: false }), { wrapper })
    const cleanOpts = useBlockerMock.mock.calls[0]?.[0] as {
      disabled: boolean
      enableBeforeUnload: () => boolean
    }
    expect(cleanOpts.disabled).toBe(true)
    expect(cleanOpts.enableBeforeUnload()).toBe(false)

    renderHook(() => useUnsavedChangesGuard({ when: true }), { wrapper })
    const dirtyOpts = useBlockerMock.mock.calls[1]?.[0] as {
      disabled: boolean
      enableBeforeUnload: () => boolean
    }
    expect(dirtyOpts.disabled).toBe(false)
    expect(dirtyOpts.enableBeforeUnload()).toBe(true)
  })

  it('delegates blocking decision to custom onConfirmLeave handler', async () => {
    useBlockerMock.mockClear()

    const denyLeave = vi.fn().mockResolvedValue(false)
    renderHook(() => useUnsavedChangesGuard({ when: true, onConfirmLeave: denyLeave }), {
      wrapper,
    })

    const opts = useBlockerMock.mock.calls[0]?.[0] as {
      shouldBlockFn: () => Promise<boolean>
    }
    expect(await opts.shouldBlockFn()).toBe(true)
    expect(denyLeave).toHaveBeenCalledTimes(1)

    const allowLeave = vi.fn().mockResolvedValue(true)
    renderHook(() => useUnsavedChangesGuard({ when: true, onConfirmLeave: allowLeave }), {
      wrapper,
    })
    const allowOpts = useBlockerMock.mock.calls[1]?.[0] as {
      shouldBlockFn: () => Promise<boolean>
    }
    expect(await allowOpts.shouldBlockFn()).toBe(false)
  })
})
