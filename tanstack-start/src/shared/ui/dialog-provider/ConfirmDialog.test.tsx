import { StrictMode, useEffect } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialog } from './ConfirmDialog'
import { DialogProvider, useDialog } from './DialogProvider'
import type { DialogOpenOptions } from './useDialog'

interface HarnessProps {
  onCancel: () => void
  onConfirm: () => Promise<void>
  options?: DialogOpenOptions
  forceMobile?: boolean
}

function ConfirmationHarness({ onCancel, onConfirm, options }: HarnessProps) {
  const { open } = useDialog()

  useEffect(() => {
    open(
      ConfirmDialog,
      'confirm-dialog-test',
      {
        title: 'Подтверждение',
        description: 'Проверка поведения диалога',
        onCancel,
        onConfirm,
      },
      options,
    )
  }, [open, onCancel, onConfirm, options])

  return null
}

function confirmationTree({ forceMobile, ...props }: HarnessProps) {
  return (
    <StrictMode>
      <DialogProvider forceMobile={forceMobile}>
        <ConfirmationHarness {...props} />
      </DialogProvider>
    </StrictMode>
  )
}

function renderConfirmation(props: HarnessProps) {
  return render(confirmationTree(props))
}

function mockMobileMatchMedia(matches: boolean) {
  const original = window.matchMedia
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
  return () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: original,
    })
  }
}

afterEach(cleanup)

describe('ConfirmDialog lifecycle', () => {
  it('does not treat StrictMode effect replay as user cancellation', () => {
    const onCancel = vi.fn()
    const onConfirm = vi.fn(() => Promise.resolve())

    renderConfirmation({ onCancel, onConfirm })

    expect(screen.getByRole('dialog', { name: 'Подтверждение' })).toBeTruthy()
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('calls onCancel once when the user explicitly cancels', async () => {
    const onCancel = vi.fn()
    const onConfirm = vi.fn(() => Promise.resolve())

    renderConfirmation({ onCancel, onConfirm })
    fireEvent.click(screen.getByRole('button', { name: 'Отмена' }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Подтверждение' })).toBeNull()
    })
    expect(onCancel).toHaveBeenCalledOnce()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it.each(['Escape', 'close button', 'outside pointer'] as const)(
    'calls onCancel once when dismissed using %s',
    async (dismissal) => {
      const onCancel = vi.fn()
      const onConfirm = vi.fn(() => Promise.resolve())

      renderConfirmation({ onCancel, onConfirm })

      if (dismissal === 'Escape') {
        fireEvent.keyDown(document, { key: 'Escape' })
      } else if (dismissal === 'close button') {
        fireEvent.click(screen.getByRole('button', { name: 'Закрыть' }))
      } else {
        const overlay = document.querySelector('[data-slot="dialog-overlay"]')
        expect(overlay).toBeTruthy()
        if (overlay) {
          fireEvent.pointerDown(overlay)
          fireEvent.pointerUp(overlay)
          fireEvent.click(overlay)
        }
      }

      await waitFor(() => {
        expect(screen.queryByRole('dialog', { name: 'Подтверждение' })).toBeNull()
      })
      expect(onCancel).toHaveBeenCalledOnce()
    },
  )

  it('keeps the dialog open after a failed confirmation and allows retry', async () => {
    const onCancel = vi.fn()
    const onConfirm = vi.fn().mockRejectedValueOnce(new Error('request failed'))

    renderConfirmation({ onCancel, onConfirm })
    fireEvent.click(screen.getByRole('button', { name: 'Подтвердить' }))

    await waitFor(() => expect(onConfirm).toHaveBeenCalledOnce())
    expect(screen.getByRole('dialog', { name: 'Подтверждение' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Подтвердить' }).hasAttribute('disabled')).toBe(false)
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('blocks Escape and outside dismissal while confirmation is pending', async () => {
    const onCancel = vi.fn()
    let resolveConfirm: (() => void) | undefined
    const onConfirm = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveConfirm = resolve
        }),
    )

    const props = { onCancel, onConfirm }
    const view = renderConfirmation(props)
    fireEvent.click(screen.getByRole('button', { name: 'Подтвердить' }))
    await waitFor(() => expect(onConfirm).toHaveBeenCalledOnce())

    view.rerender(confirmationTree(props))

    fireEvent.keyDown(document, { key: 'Escape' })
    const overlay = document.querySelector('[data-slot="dialog-overlay"]')
    if (overlay) {
      fireEvent.pointerDown(overlay)
      fireEvent.pointerUp(overlay)
      fireEvent.click(overlay)
    }

    expect(screen.getByRole('dialog', { name: 'Подтверждение' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Закрыть' })).toBeNull()
    expect(onCancel).not.toHaveBeenCalled()

    await act(async () => {
      resolveConfirm?.()
    })
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Подтверждение' })).toBeNull()
    })
    expect(onCancel).not.toHaveBeenCalled()
  })
})

describe('ConfirmDialog responsive mobile bottom sheet', () => {
  it('renders as a bottom-sheet Drawer on mobile viewports (< 768px)', () => {
    const restore = mockMobileMatchMedia(true)
    try {
      const onCancel = vi.fn()
      const onConfirm = vi.fn(() => Promise.resolve())

      renderConfirmation({ onCancel, onConfirm })

      const dialog = screen.getByRole('dialog', { name: 'Подтверждение' })
      expect(dialog.getAttribute('data-slot')).toBe('drawer-content')
      expect(dialog.getAttribute('data-responsive-dialog')).toBe('bottom-sheet')
      expect(dialog.getAttribute('data-swipe-direction')).toBe('down')
      expect(document.querySelector('[data-slot="dialog-content"]')).toBeNull()
    } finally {
      restore()
    }
  })

  it('calls onCancel once when mobile bottom sheet is dismissed via close button or Escape', async () => {
    const restore = mockMobileMatchMedia(true)
    try {
      const onCancel = vi.fn()
      const onConfirm = vi.fn(() => Promise.resolve())

      renderConfirmation({ onCancel, onConfirm })
      fireEvent.click(screen.getByRole('button', { name: 'Закрыть' }))

      await waitFor(() => {
        expect(screen.queryByRole('dialog', { name: 'Подтверждение' })).toBeNull()
      })
      expect(onCancel).toHaveBeenCalledOnce()
    } finally {
      restore()
    }
  })

  it('blocks dismissal on mobile bottom sheet while confirmation is pending', async () => {
    const restore = mockMobileMatchMedia(true)
    try {
      const onCancel = vi.fn()
      let resolveConfirm: (() => void) | undefined
      const onConfirm = vi.fn(
        () =>
          new Promise<void>((resolve) => {
            resolveConfirm = resolve
          }),
      )

      renderConfirmation({ onCancel, onConfirm })
      fireEvent.click(screen.getByRole('button', { name: 'Подтвердить' }))
      await waitFor(() => expect(onConfirm).toHaveBeenCalledOnce())

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(screen.getByRole('dialog', { name: 'Подтверждение' })).toBeTruthy()
      expect(screen.queryByRole('button', { name: 'Закрыть' })).toBeNull()
      expect(onCancel).not.toHaveBeenCalled()

      await act(async () => {
        resolveConfirm?.()
      })
      await waitFor(() => {
        expect(screen.queryByRole('dialog', { name: 'Подтверждение' })).toBeNull()
      })
      expect(onCancel).not.toHaveBeenCalled()
    } finally {
      restore()
    }
  })

  it('keeps centered Dialog on mobile when mobileVariant="dialog" is passed', () => {
    const restore = mockMobileMatchMedia(true)
    try {
      const onCancel = vi.fn()
      const onConfirm = vi.fn(() => Promise.resolve())

      renderConfirmation({
        onCancel,
        onConfirm,
        options: { mobileVariant: 'dialog' },
      })

      const dialog = screen.getByRole('dialog', { name: 'Подтверждение' })
      expect(dialog.getAttribute('data-slot')).toBe('dialog-content')
      expect(document.querySelector('[data-slot="drawer-content"]')).toBeNull()
    } finally {
      restore()
    }
  })
})
