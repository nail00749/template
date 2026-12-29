import { afterEach, describe, expect, it } from 'vitest'
import { getBrowserThemePreference, isTheme, resolveThemePreference } from './theme'

afterEach(() => {
  delete document.documentElement.dataset.theme
})

describe('theme contract', () => {
  it('accepts only light and dark and falls back to system for absent or invalid values', () => {
    expect(isTheme('light')).toBe(true)
    expect(isTheme('dark')).toBe(true)
    expect(isTheme('system')).toBe(false)

    expect(resolveThemePreference('dark')).toBe('dark')
    expect(resolveThemePreference('light')).toBe('light')
    for (const value of [undefined, null, '', 'system', 'DARK', '<script>']) {
      expect(resolveThemePreference(value)).toBe('system')
    }
  })

  it('reads the initial browser theme preference from documentElement.dataset.theme', () => {
    document.documentElement.dataset.theme = 'dark'
    expect(getBrowserThemePreference()).toBe('dark')

    document.documentElement.dataset.theme = 'invalid'
    expect(getBrowserThemePreference()).toBe('system')
  })
})
