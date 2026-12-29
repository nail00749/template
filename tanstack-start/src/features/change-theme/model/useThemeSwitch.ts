import { useCallback, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { useTheme, type Theme } from '@/shared/lib/theme'

const emptySubscribe = () => () => undefined

export function useThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme()
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  )
  const isLight = resolvedTheme !== 'dark'

  const switchTheme = useCallback(
    (next: Theme, animate = true) => {
      const root = document.documentElement
      if (root.dataset.themeTransition) {
        return
      }
      if (
        !animate ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
        typeof document.startViewTransition !== 'function'
      ) {
        setTheme(next)
        return
      }

      root.dataset.themeTransition = next
      const finish = () => {
        delete root.dataset.themeTransition
      }
      try {
        const transition = document.startViewTransition(() => {
          flushSync(() => setTheme(next))
        })
        void transition.finished.then(finish, finish)
      } catch {
        finish()
        setTheme(next)
      }
    },
    [setTheme],
  )

  const toggleTheme = useCallback(
    (animate = true) => {
      switchTheme(isLight ? 'dark' : 'light', animate)
    },
    [isLight, switchTheme],
  )

  return {
    checked: isLight,
    disabled: !hydrated,
    switchTheme,
    toggleTheme,
  }
}
