import { createContext, useContext } from 'react'

export const APP_THEMES = ['light', 'dark'] as const
export type Theme = (typeof APP_THEMES)[number]
export type ThemePreference = Theme | 'system'

export const THEME_COOKIE_NAME = 'APP_THEME'
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

export function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark'
}

export function resolveThemePreference(value: unknown): ThemePreference {
  return isTheme(value) ? value : 'system'
}

export function getBrowserThemePreference(): ThemePreference {
  if (typeof document === 'undefined') {
    return 'system'
  }
  return resolveThemePreference(document.documentElement.dataset.theme)
}

interface ThemeContextValue {
  resolvedTheme: Theme
  setTheme: (theme: Theme) => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)

export function useTheme() {
  const value = useContext(ThemeContext)
  if (!value) {
    throw new Error('useTheme must be used within ThemeContext')
  }
  return value
}
