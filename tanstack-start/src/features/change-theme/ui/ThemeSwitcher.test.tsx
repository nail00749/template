import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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

afterEach(() => {
  cleanup()
  setThemeMock.mockReset()
  currentTheme = 'light'
  delete document.documentElement.dataset.themeTransition
  vi.restoreAllMocks()
})

describe('ThemeSwitcher', () => {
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
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      matches: false,
      media: '',
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    })

    render(<ThemeSwitcher />)

    const button = screen.getByRole('button', { name: 'Включить светлую тему' })
    fireEvent.click(button, { clientX: 200, clientY: 40 })

    expect(startViewTransition).toHaveBeenCalledOnce()
    expect(setThemeMock).toHaveBeenCalledWith('light')
    expect(document.documentElement.style.getPropertyValue('--theme-transition-x')).toBe('200px')
    expect(document.documentElement.style.getPropertyValue('--theme-transition-y')).toBe('40px')

    await finished
    expect(document.documentElement.dataset.themeTransition).toBeUndefined()
  })
})
