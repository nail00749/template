import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { IntlayerProvider } from 'react-intlayer'
import { afterEach, describe, expect, it } from 'vitest'
import { Toaster, toast } from './toast'

function renderToaster() {
  return render(
    <IntlayerProvider
      locale="ru"
      isCookieEnabled={false}
    >
      <Toaster position="top-right" />
    </IntlayerProvider>,
  )
}

describe('Base UI toast', () => {
  afterEach(() => {
    act(() => {
      toast.dismiss()
    })
    cleanup()
  })

  it('renders success and error toasts via global toast manager', async () => {
    renderToaster()

    act(() => {
      toast.success('Сохранено', { description: 'Изменения применены' })
      toast.error('Ошибка сети')
    })

    expect(await screen.findByRole('heading', { name: 'Сохранено' })).toBeTruthy()
    expect(screen.getByText('Изменения применены')).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain('Ошибка сети')
  })

  it('closes a toast when clicking the close button', async () => {
    renderToaster()

    act(() => {
      toast.info('Уведомление для закрытия')
    })

    expect(await screen.findByRole('heading', { name: 'Уведомление для закрытия' })).toBeTruthy()

    const closeButton = screen.getByLabelText('Закрыть уведомление')
    fireEvent.click(closeButton)

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Уведомление для закрытия' })).toBeNull()
    })
  })
})
