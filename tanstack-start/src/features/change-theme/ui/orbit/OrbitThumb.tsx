import { useLayoutEffect, useRef } from 'react'
import { animateSparks } from './animateSparks'
import styles from './OrbitThumb.module.css'

interface OrbitThumbProps {
  checked: boolean
  disabled: boolean
}

export function OrbitThumb({ checked, disabled }: OrbitThumbProps) {
  const track = useRef<HTMLSpanElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const previous = useRef({ checked, disabled })
  const phase = checked ? 'day' : 'night'

  useLayoutEffect(() => {
    const last = previous.current
    previous.current = { checked, disabled }
    if (
      disabled ||
      last.disabled ||
      last.checked === checked ||
      !track.current ||
      !canvas.current ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }

    const controller = new AbortController()
    track.current.dataset.moving = ''
    animateSparks(canvas.current, checked ? 'light' : 'dark', controller.signal)
    return () => controller.abort()
  }, [checked, disabled])

  return (
    <span
      key={phase}
      ref={track}
      aria-hidden="true"
      className={styles.track}
      data-phase={phase}
    >
      <span className={styles.thumb}>
        <canvas
          ref={canvas}
          className={styles.sparks}
        />
      </span>
    </span>
  )
}
