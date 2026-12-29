import { useCallback, useMemo, useState, useSyncExternalStore } from 'react'
import { setRequestTheme, type Theme, type ThemePreference } from '@/shared/lib/theme'

const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)'

// Runs before paint only when no explicit theme cookie was sent by the server.
export const systemThemeScript = `if(window.matchMedia?.('${DARK_MEDIA_QUERY}').matches)document.documentElement.className='dark'`

function subscribeSystemTheme(onChange: () => void) {
  const media = window.matchMedia?.(DARK_MEDIA_QUERY)
  media?.addEventListener('change', onChange)
  return () => media?.removeEventListener('change', onChange)
}

function getSystemTheme(): Theme {
  return window.matchMedia?.(DARK_MEDIA_QUERY).matches ? 'dark' : 'light'
}

export function useDocumentTheme(initialTheme: ThemePreference = 'system') {
  const [preference, setPreference] = useState<ThemePreference>(initialTheme)
  const resolvedTheme = useSyncExternalStore<Theme>(
    subscribeSystemTheme,
    () => (preference === 'system' ? getSystemTheme() : preference),
    () => (preference === 'dark' ? 'dark' : 'light'),
  )

  const setTheme = useCallback((next: Theme) => {
    setPreference(next)
    void setRequestTheme({ data: next }).catch(() => undefined)
  }, [])

  return useMemo(() => ({ resolvedTheme, setTheme }), [resolvedTheme, setTheme])
}
