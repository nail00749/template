import { useTheme } from 'next-themes'
import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { useIntlayer } from 'react-intlayer'

import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'

import styles from './ThemeSwitcher.module.css'

const emptySubscribe = () => () => undefined

function useIsHydrated() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  )
}

export interface ThemeSwitcherProps {
  className?: string
}

export function ThemeSwitcher({ className }: ThemeSwitcherProps) {
  const { resolvedTheme, setTheme } = useTheme()
  const content = useIntlayer('theme-switcher')
  const isHydrated = useIsHydrated()
  const isDark = isHydrated && resolvedTheme === 'dark'

  const action = isDark ? content.switchToLight : content.switchToDark
  const ariaLabel = isHydrated ? action.value : content.label.value

  const handleToggle = () => {
    const nextTheme = isDark ? 'light' : 'dark'
    const root = document.documentElement
    if (
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
      typeof document.startViewTransition !== 'function'
    ) {
      setTheme(nextTheme)
      return
    }

    if (root.dataset.themeTransition) {
      return
    }

    root.dataset.themeTransition = nextTheme
    const clearTransition = () => {
      delete root.dataset.themeTransition
    }
    try {
      const transition = document.startViewTransition(() => {
        flushSync(() => setTheme(nextTheme))
      })
      void transition.finished.then(clearTransition, clearTransition)
    } catch {
      clearTransition()
      setTheme(nextTheme)
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      disabled={!isHydrated}
      onClick={handleToggle}
      aria-label={ariaLabel}
      title={ariaLabel}
      className={cn('w-[68px] rounded-full border-0', styles.switcher, className)}
    >
      <span
        aria-hidden="true"
        className={styles.track}
      >
        <span className={styles.sun} />
        <span className={styles.sparks}>
          <svg
            focusable="false"
            viewBox="-64 -64 128 128"
            fill="none"
          >
            {sparkTrails.map((d, index) => (
              <path
                key={index}
                d={d}
                stroke="currentColor"
                strokeWidth={0.45 + index * 0.12}
              />
            ))}
          </svg>
        </span>
        <span className={styles.moon} />
      </span>
    </Button>
  )
}

// Fixed spiral trails keep server and client markup identical.
const sparkTrails = Array.from({ length: 3 }, (_, layer) =>
  Array.from({ length: 80 }, (_, i) => {
    const radius = 14 + ((i * 17 + layer * 7) % 31)
    const angle = i * 2.4 + layer * 2 + radius / 16 + Math.sin(i * 42 + layer) * 0.32
    const length = 1 + ((i * 13 + layer) % 5)
    const x = radius * Math.cos(angle)
    const y = radius * Math.sin(angle)
    const dx = length * Math.cos(angle + 1)
    const dy = length * Math.sin(angle + 1)
    return `M${x.toFixed(1)} ${y.toFixed(1)}l${dx.toFixed(1)} ${dy.toFixed(1)}`
  }).join(''),
)
