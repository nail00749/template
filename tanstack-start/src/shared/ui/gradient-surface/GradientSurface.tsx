import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { buildCssGradient } from './gradient-export'
import {
  DEFAULT_GRADIENT_PRESET_ID,
  getGradientPreset,
  type GradientColorTuple,
  type GradientConfig,
  type GradientPresetId,
  type GradientSurfaceMode,
} from './gradient-presets'
import { createGradientShaderRenderer, type GradientShaderRenderer } from './gradient-shader'
import styles from './gradient-surface.module.css'

export interface GradientSurfaceProps {
  preset?: GradientPresetId
  colors?: GradientColorTuple
  mode?: GradientSurfaceMode
  grain?: number
  glassIntensity?: number
  ribCount?: number
  speed?: number
  animated?: boolean
  className?: string
  children?: ReactNode
  canvasRef?: React.RefObject<HTMLCanvasElement | null>
  'aria-label'?: string
}

export function GradientSurface({
  preset = DEFAULT_GRADIENT_PRESET_ID,
  colors,
  mode,
  grain,
  glassIntensity,
  ribCount,
  speed,
  animated = true,
  className,
  children,
  canvasRef: externalCanvasRef,
  'aria-label': ariaLabel,
}: GradientSurfaceProps) {
  const internalCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const canvasRef = externalCanvasRef ?? internalCanvasRef
  const containerRef = useRef<HTMLDivElement | null>(null)
  const rendererRef = useRef<GradientShaderRenderer | null>(null)
  const elapsedRef = useRef(0)
  const [webglAvailable, setWebglAvailable] = useState(true)

  const basePreset = getGradientPreset(preset)

  const config = useMemo<GradientConfig>(
    () => ({
      colors: colors ?? basePreset.colors,
      mode: mode ?? basePreset.mode,
      grain: grain ?? basePreset.grain,
      glassIntensity: glassIntensity ?? basePreset.glassIntensity,
      ribCount: ribCount ?? basePreset.ribCount,
      speed: speed ?? basePreset.speed,
    }),
    [
      basePreset.colors,
      basePreset.glassIntensity,
      basePreset.grain,
      basePreset.mode,
      basePreset.ribCount,
      basePreset.speed,
      colors,
      glassIntensity,
      grain,
      mode,
      ribCount,
      speed,
    ],
  )

  const configRef = useRef(config)
  const animatedRef = useRef(animated)

  useEffect(() => {
    configRef.current = config
    animatedRef.current = animated
  }, [animated, config])

  const fallbackBackground = useMemo(
    () => buildCssGradient(config.colors, config.mode),
    [config.colors, config.mode],
  )

  // Initialize a single WebGL renderer per mounted surface
  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) {
      return
    }

    const renderer = createGradientShaderRenderer(canvas)
    if (!renderer) {
      setWebglAvailable(false)
      return
    }

    rendererRef.current = renderer
    setWebglAvailable(true)

    const syncSize = () => {
      const rect = container.getBoundingClientRect()
      const width = rect.width || container.clientWidth || 320
      const height = rect.height || container.clientHeight || 480
      renderer.resize(width, height, window.devicePixelRatio || 1)
      renderer.render(configRef.current, elapsedRef.current)
    }

    syncSize()

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null

    resizeObserver?.observe(container)

    return () => {
      resizeObserver?.disconnect()
      renderer.destroy()
      rendererRef.current = null
    }
  }, [canvasRef])

  // Drive animation loop or render an immediate frame when paused/updated
  useEffect(() => {
    const renderer = rendererRef.current
    if (!renderer || !webglAvailable) {
      return
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const shouldAnimate = animated && !prefersReducedMotion && config.speed > 0

    if (!shouldAnimate) {
      renderer.render(config, elapsedRef.current)
      return
    }

    let rafId = 0
    let lastTimestamp = performance.now()

    const tick = (now: number) => {
      const dt = Math.min((now - lastTimestamp) / 1000, 0.1)
      lastTimestamp = now

      const currentConfig = configRef.current
      if (animatedRef.current && currentConfig.speed > 0) {
        elapsedRef.current += dt * currentConfig.speed
      }

      renderer.render(currentConfig, elapsedRef.current)
      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)

    return () => {
      window.cancelAnimationFrame(rafId)
    }
  }, [animated, config, webglAvailable])

  return (
    <div
      ref={containerRef}
      data-slot="gradient-surface"
      data-gradient-mode={config.mode}
      aria-label={ariaLabel}
      className={cn(styles.surface, className)}
      style={{ background: fallbackBackground }}
    >
      {webglAvailable && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={styles.canvas}
        />
      )}
      {children ? <div className={styles.content}>{children}</div> : null}
    </div>
  )
}
