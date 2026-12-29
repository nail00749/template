import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { animateSparks } from './orbit/animateSparks'
import { ThemeSwitcher } from './ThemeSwitcher'

vi.mock('./orbit/animateSparks', () => ({ animateSparks: vi.fn() }))

const setThemeMock = vi.fn()
let currentTheme: 'light' | 'dark' = 'light'

vi.mock('@/shared/lib/theme', () => ({
  useTheme: () => ({
    resolvedTheme: currentTheme,
    setTheme: setThemeMock,
  }),
}))

vi.mock('react-intlayer', () => ({
  useIntlayer: () => ({
    label: { value: 'Светлая тема' },
    switchToDark: { value: 'Включить тёмную тему' },
    switchToLight: { value: 'Включить светлую тему' },
  }),
}))

function mockMotionPreference(matches: boolean) {
  vi.spyOn(window, 'matchMedia').mockReturnValue({
    matches,
    media: '',
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  })
}

afterEach(() => {
  cleanup()
  vi.mocked(animateSparks).mockReset()
  setThemeMock.mockReset()
  currentTheme = 'light'
  delete document.documentElement.dataset.themeTransition
  Reflect.deleteProperty(document, 'startViewTransition')
  vi.restoreAllMocks()
})

describe('ThemeSwitcher', () => {
  it('enables the button only once the client can handle clicks', () => {
    const container = document.createElement('div')
    container.innerHTML = renderToString(<ThemeSwitcher />)
    expect(container.querySelector('input')?.disabled).toBe(true)
    document.body.append(container)
    render(<ThemeSwitcher />, { container, hydrate: true })
    expect(screen.getByRole('switch', { name: 'Светлая тема' }).hasAttribute('aria-disabled')).toBe(
      false,
    )
  })

  it('toggles from light to dark theme', () => {
    render(<ThemeSwitcher />)

    const button = screen.getByRole('switch', { name: 'Светлая тема' })
    expect(button.getAttribute('aria-checked')).toBe('true')
    expect(button.querySelector('canvas')).toBeNull()
    fireEvent.click(button)

    expect(setThemeMock).toHaveBeenCalledWith('dark')
  })

  it('toggles from dark to light theme and uses View Transition when available', async () => {
    currentTheme = 'dark'
    let finish = () => {}
    const finished = new Promise<void>((resolve) => {
      finish = resolve
    })
    const startViewTransition = vi.fn((callback: () => void) => {
      callback()
      return {
        finished,
        ready: Promise.resolve(),
        updateCallbackDone: Promise.resolve(),
        skipTransition: () => undefined,
        types: new Set<string>(),
      }
    })
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      value: startViewTransition,
    })
    mockMotionPreference(false)

    render(<ThemeSwitcher variant="orbit" />)

    const button = screen.getByRole('switch', { name: 'Светлая тема' })
    fireEvent.click(button)

    expect(startViewTransition).toHaveBeenCalledOnce()
    expect(setThemeMock).toHaveBeenCalledWith('light')
    expect(document.documentElement.dataset.themeTransition).toBe('light')
    fireEvent.click(button)
    expect(startViewTransition).toHaveBeenCalledOnce()

    expect(button.dataset.themeSwitcher).toBe('orbit')
    finish()
    await finished
    expect(document.documentElement.dataset.themeTransition).toBeUndefined()
  })

  it('animates only accepted orbit changes and stops sparks on unmount', () => {
    mockMotionPreference(false)
    const { rerender, unmount } = render(<ThemeSwitcher variant="orbit" />)
    const control = screen.getByRole('switch')
    fireEvent.click(control)
    expect(animateSparks).not.toHaveBeenCalled()
    currentTheme = 'dark'
    rerender(<ThemeSwitcher variant="orbit" />)
    expect(control.getAttribute('aria-checked')).toBe('false')
    const [, theme, signal] = vi.mocked(animateSparks).mock.calls[0]
    expect(theme).toBe('dark')
    expect(signal.aborted).toBe(false)
    unmount()
    expect(signal.aborted).toBe(true)
  })

  it('switches immediately when reduced motion is requested', () => {
    const startViewTransition = vi.fn()
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      value: startViewTransition,
    })
    mockMotionPreference(true)
    render(<ThemeSwitcher variant="orbit" />)
    fireEvent.click(screen.getByRole('switch', { name: 'Светлая тема' }))
    expect(startViewTransition).not.toHaveBeenCalled()
    expect(setThemeMock).toHaveBeenCalledWith('dark')
    expect(document.documentElement.dataset.themeTransition).toBeUndefined()
  })
})
