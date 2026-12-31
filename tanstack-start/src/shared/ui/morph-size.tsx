import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import styles from './morph-size.module.css'

export interface MorphWidthProps {
  children: ReactNode
  /** Key that triggers an active spring morph animation when content changes */
  contentKey?: string | number | boolean
  className?: string
}

/**
 * Smoothly animates inline width changes with an active spring overshoot curve
 * so buttons, badges, and pills stretch/shrink elastically instead of snapping.
 */
export function MorphWidth({ children, contentKey, className }: MorphWidthProps) {
  const measureRef = useRef<HTMLSpanElement | null>(null)
  const [width, setWidth] = useState<number | undefined>(undefined)

  useLayoutEffect(() => {
    const el = measureRef.current
    if (!el) {
      return
    }

    const update = () => {
      // Use layout width (scrollWidth / offsetWidth), never getBoundingClientRect(),
      // so CSS entry transforms cannot under-measure width.
      const next = Math.max(el.scrollWidth, el.offsetWidth)
      if (next > 0) {
        setWidth(next)
      }
    }

    update()

    if (typeof ResizeObserver === 'undefined') {
      return
    }

    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => {
      observer.disconnect()
    }
  }, [contentKey, children])

  const style: CSSProperties | undefined = width !== undefined ? { width: `${width}px` } : undefined

  return (
    <span
      data-slot="morph-width"
      style={style}
      className={cn(
        styles.root,
        'relative inline-flex items-center overflow-hidden align-middle',
        className,
      )}
    >
      <span
        ref={measureRef}
        key={contentKey === undefined ? undefined : String(contentKey)}
        className={cn(styles.content, 'inline-flex items-center whitespace-nowrap')}
      >
        {children}
      </span>
    </span>
  )
}
