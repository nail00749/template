import { useEffect, useRef } from 'react'
import { Loader2Icon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import { cn } from '@/shared/lib/utils'
import { computeSpinnerDots, getSpinnerDotFill, SPINNER_INITIAL_TIME_SEC } from './spinner-motion'
import type { AnimatedSpinnerVariant, SpinnerTone } from './spinner-motion'

export type SpinnerVariant = 'default' | AnimatedSpinnerVariant

export interface SpinnerProps extends React.ComponentProps<'svg'> {
  variant?: SpinnerVariant
  tone?: SpinnerTone
}

function applySpinnerFrame(
  circles: readonly SVGCircleElement[],
  variant: AnimatedSpinnerVariant,
  tone: SpinnerTone,
  timeSec: number,
) {
  const dots = computeSpinnerDots(variant, timeSec)
  const count = Math.min(circles.length, dots.length)

  for (let i = 0; i < count; i++) {
    const circle = circles[i]
    const dot = dots[i]
    circle.setAttribute('cx', String(dot.cx))
    circle.setAttribute('cy', String(dot.cy))
    circle.setAttribute('r', String(dot.r))
    circle.setAttribute('fill', getSpinnerDotFill(dot.colorIndex, tone))
    circle.setAttribute('fill-opacity', String(dot.opacity))
  }
}

interface AnimatedSpinnerProps extends React.ComponentProps<'svg'> {
  variant: AnimatedSpinnerVariant
  tone: SpinnerTone
  defaultLabel: string
}

function AnimatedSpinner({
  variant,
  tone,
  defaultLabel,
  className,
  'aria-label': ariaLabel,
  ...props
}: AnimatedSpinnerProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const initialDots = computeSpinnerDots(variant, SPINNER_INITIAL_TIME_SEC)

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) {
      return
    }

    const circles = Array.from(svg.querySelectorAll('circle'))
    if (circles.length === 0) {
      return
    }

    const motionQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null

    let frameId = 0
    let startTimestamp: number | null = null

    const stop = () => {
      if (frameId !== 0) {
        window.cancelAnimationFrame(frameId)
        frameId = 0
      }
      startTimestamp = null
    }

    const tick = (timestamp: number) => {
      if (startTimestamp === null) {
        startTimestamp = timestamp
      }
      const elapsedSec = (timestamp - startTimestamp) / 1000
      applySpinnerFrame(circles, variant, tone, SPINNER_INITIAL_TIME_SEC + elapsedSec)
      frameId = window.requestAnimationFrame(tick)
    }

    const syncPlayback = () => {
      if (motionQuery?.matches || document.hidden) {
        stop()
        if (motionQuery?.matches) {
          applySpinnerFrame(circles, variant, tone, SPINNER_INITIAL_TIME_SEC)
        }
        return
      }
      if (frameId === 0) {
        frameId = window.requestAnimationFrame(tick)
      }
    }

    syncPlayback()

    const handleVisibilityChange = () => {
      syncPlayback()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    motionQuery?.addEventListener('change', syncPlayback)

    return () => {
      stop()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      motionQuery?.removeEventListener('change', syncPlayback)
    }
  }, [variant, tone])

  return (
    <svg
      ref={svgRef}
      role="status"
      aria-label={ariaLabel ?? defaultLabel}
      data-slot="spinner"
      data-variant={variant}
      viewBox="-24 -24 48 48"
      className={cn('size-4 shrink-0 overflow-visible', className)}
      {...props}
    >
      {initialDots.map((dot, index) => (
        <circle
          key={index}
          cx={dot.cx}
          cy={dot.cy}
          r={dot.r}
          fill={getSpinnerDotFill(dot.colorIndex, tone)}
          fillOpacity={dot.opacity}
        />
      ))}
    </svg>
  )
}

function Spinner({
  variant = 'default',
  tone = 'mono',
  className,
  'aria-label': ariaLabel,
  ...props
}: SpinnerProps) {
  const content = useIntlayer('shared-ui-spinner')

  if (variant !== 'default') {
    return (
      <AnimatedSpinner
        variant={variant}
        tone={tone}
        defaultLabel={content.loading.value}
        aria-label={ariaLabel}
        className={className}
        {...props}
      />
    )
  }

  return (
    <Loader2Icon
      role="status"
      aria-label={ariaLabel ?? content.loading.value}
      data-slot="spinner"
      data-variant="default"
      className={cn('size-4 animate-spin', className)}
      {...props}
    />
  )
}

export { Spinner }
export type { SpinnerTone }
