import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeSwitcher } from './ThemeSwitcher'

const setThemeMock = vi.fn()
let currentTheme: 'light' | 'dark' = 'light'

vi.mock('next-themes', () => ({
  useTheme: () => ({
    resolvedTheme: currentTheme,
    setTheme: setThemeMock,
  }),
}))

vi.mock('react-intlayer', () => ({
  useIntlayer: () => ({
    label: { value: 'Переключить тему' },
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
    expect(container.querySelector('button')?.disabled).toBe(true)
    document.body.append(container)
    render(<ThemeSwitcher />, { container, hydrate: true })
    expect(
      screen.getByRole('button', { name: 'Включить тёмную тему' }).hasAttribute('disabled'),
    ).toBe(false)
  })

  it('toggles from light to dark theme', () => {
    render(<ThemeSwitcher />)

    const button = screen.getByRole('button', { name: 'Включить тёмную тему' })
    fireEvent.click(button)

    expect(setThemeMock).toHaveBeenCalledWith('dark')
  })

  it('toggles from dark to light theme and uses View Transition when available', async () => {
    currentTheme = 'dark'
    const finished = Promise.resolve()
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

    render(<ThemeSwitcher />)

    const button = screen.getByRole('button', { name: 'Включить светлую тему' })
    fireEvent.click(button)

    expect(startViewTransition).toHaveBeenCalledOnce()
    expect(setThemeMock).toHaveBeenCalledWith('light')
    expect(document.documentElement.dataset.themeTransition).toBe('light')
    fireEvent.click(button)
    expect(startViewTransition).toHaveBeenCalledOnce()

    await finished
    expect(document.documentElement.dataset.themeTransition).toBeUndefined()
  })

  it('switches immediately when reduced motion is requested', () => {
    const startViewTransition = vi.fn()
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      value: startViewTransition,
    })
    mockMotionPreference(true)
    render(<ThemeSwitcher />)
    fireEvent.click(screen.getByRole('button', { name: 'Включить тёмную тему' }))
    expect(startViewTransition).not.toHaveBeenCalled()
    expect(setThemeMock).toHaveBeenCalledWith('dark')
    expect(document.documentElement.dataset.themeTransition).toBeUndefined()
  })
})
