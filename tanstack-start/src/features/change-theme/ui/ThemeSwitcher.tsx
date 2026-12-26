import { MoonIcon, SunIcon } from 'lucide-react'
import { useTheme } from 'next-themes'
import type { MouseEvent } from 'react'
import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { useIntlayer } from 'react-intlayer'

import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'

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

  const ariaLabel = isHydrated
    ? isDark
      ? content.switchToLight.value
      : content.switchToDark.value
    : content.label.value

  const handleToggle = (event: MouseEvent<HTMLButtonElement>) => {
    const nextTheme = isDark ? 'light' : 'dark'
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (
      typeof document === 'undefined' ||
      prefersReducedMotion ||
      typeof document.startViewTransition !== 'function'
    ) {
      setTheme(nextTheme)
      return
    }

    const rect = event.currentTarget.getBoundingClientRect()
    const hasPointerCoords = event.clientX !== 0 || event.clientY !== 0
    const x = hasPointerCoords ? event.clientX : rect.left + rect.width / 2
    const y = hasPointerCoords ? event.clientY : rect.top + rect.height / 2
    const maxRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    )

    const root = document.documentElement
    root.style.setProperty('--theme-transition-x', `${x}px`)
    root.style.setProperty('--theme-transition-y', `${y}px`)
    root.style.setProperty('--theme-transition-r', `${maxRadius}px`)
    root.dataset.themeTransition = 'active'

    try {
      const transition = document.startViewTransition(() => {
        flushSync(() => {
          setTheme(nextTheme)
        })
      })

      void transition.finished.finally(() => {
        delete root.dataset.themeTransition
      })
    } catch {
      delete root.dataset.themeTransition
      setTheme(nextTheme)
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="icon-sm"
      onClick={handleToggle}
      aria-label={ariaLabel}
      title={ariaLabel}
      className={cn('relative overflow-hidden', className)}
    >
      <span
        aria-hidden="true"
        className="relative flex size-4 items-center justify-center"
      >
        <SunIcon
          className={cn(
            'size-4 transition-[opacity,scale,filter,rotate] duration-300 ease-[cubic-bezier(0.2,0,0,1)]',
            isDark
              ? 'scale-[0.25] -rotate-45 opacity-0 blur-[4px]'
              : 'scale-100 rotate-0 opacity-100 blur-0',
          )}
        />
        <MoonIcon
          className={cn(
            'absolute size-4 transition-[opacity,scale,filter,rotate] duration-300 ease-[cubic-bezier(0.2,0,0,1)]',
            isDark
              ? 'scale-100 rotate-0 opacity-100 blur-0'
              : 'scale-[0.25] rotate-45 opacity-0 blur-[4px]',
          )}
        />
      </span>
    </Button>
  )
}
