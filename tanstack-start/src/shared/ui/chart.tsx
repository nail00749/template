import { createContext, useContext, useLayoutEffect, useId, useMemo, useRef } from 'react'
import { XIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import type { ChartCurve, ChartValue } from '@tanstack/charts'
import {
  Chart as TanStackTooltipChart,
  type ChartProps as TanStackTooltipChartProps,
  type ChartTooltipBodyRenderContext,
} from '@tanstack/charts/react/tooltip'
import type { ComponentProps, ComponentType, CSSProperties, ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import styles from './chart.module.css'

export const CHART_TOOLTIP_CLASS = 'ts-chart-tooltip'

function buildMonotonePath(
  points: readonly (readonly [number, number])[],
  startCommand: 'M' | 'L',
) {
  const n = points.length
  if (n === 0) {
    return ''
  }
  const first = points[0]
  if (n === 1) {
    return `${startCommand}${first[0]},${first[1]}`
  }
  if (n === 2) {
    const second = points[1]
    return `${startCommand}${first[0]},${first[1]}L${second[0]},${second[1]}`
  }

  const slopes: number[] = []
  for (let i = 0; i < n - 1; i += 1) {
    const dx = points[i + 1][0] - points[i][0]
    slopes.push(dx === 0 ? 0 : (points[i + 1][1] - points[i][1]) / dx)
  }

  const tangents = Array.from({ length: n }, () => 0)
  tangents[0] = slopes[0]
  tangents[n - 1] = slopes[n - 2]
  for (let i = 1; i < n - 1; i += 1) {
    const prev = slopes[i - 1]
    const next = slopes[i]
    tangents[i] = prev * next <= 0 ? 0 : (prev + next) / 2
  }

  for (let i = 0; i < n - 1; i += 1) {
    const slope = slopes[i]
    if (slope === 0) {
      tangents[i] = 0
      tangents[i + 1] = 0
      continue
    }
    const alpha = tangents[i] / slope
    const beta = tangents[i + 1] / slope
    const magSq = alpha * alpha + beta * beta
    if (magSq > 9) {
      const scale = 3 / Math.sqrt(magSq)
      tangents[i] = scale * alpha * slope
      tangents[i + 1] = scale * beta * slope
    }
  }

  let path = `${startCommand}${first[0]},${first[1]}`
  for (let i = 0; i < n - 1; i += 1) {
    const [x0, y0] = points[i]
    const [x1, y1] = points[i + 1]
    const dx = x1 - x0
    const cp1x = x0 + dx / 3
    const cp1y = y0 + (tangents[i] * dx) / 3
    const cp2x = x1 - dx / 3
    const cp2y = y1 - (tangents[i + 1] * dx) / 3
    path += `C${cp1x},${cp1y},${cp2x},${cp2y},${x1},${y1}`
  }

  return path
}

export const monotoneXCurve: ChartCurve = {
  line(points) {
    return buildMonotonePath(points, 'M')
  },
  area(top, bottom) {
    if (top.length === 0 || bottom.length === 0) {
      return ''
    }
    const upper = buildMonotonePath(top, 'M')
    const reversedBottom = [...bottom].reverse()
    const lower = buildMonotonePath(reversedBottom, 'L')
    return `${upper}${lower}Z`
  },
}

const DEFAULT_PALETTE = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
] as const

export interface ChartSeriesConfig {
  label: ReactNode
  color?: string
  icon?: ComponentType<{ className?: string }>
}

export type ChartConfig = Record<string, ChartSeriesConfig>

interface ChartContextValue {
  config: ChartConfig
  chartId: string
}

const ChartContext = createContext<ChartContextValue | null>(null)

export function useChart(): ChartContextValue {
  const context = useContext(ChartContext)
  if (!context) {
    throw new Error('useChart must be used within a <ChartContainer />')
  }
  return context
}

export function getChartSeriesColor(config: ChartConfig, key: string, fallbackIndex = 0): string {
  const configured = config[key]?.color
  if (configured) {
    return configured
  }
  return DEFAULT_PALETTE[fallbackIndex % DEFAULT_PALETTE.length]
}

export interface ChartContainerProps extends ComponentProps<'div'> {
  config: ChartConfig
  id?: string
}

export function ChartContainer({
  id,
  config,
  className,
  style,
  children,
  ...props
}: ChartContainerProps) {
  const reactId = useId()
  const chartId = `chart-${(id ?? reactId).replaceAll(':', '')}`

  const cssVariables = useMemo(() => {
    const vars: Record<string, string> = {}
    const entries = Object.entries(config)
    for (const [index, [key, item]] of entries.entries()) {
      const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, '-')
      vars[`--color-${safeKey}`] = item.color ?? DEFAULT_PALETTE[index % DEFAULT_PALETTE.length]
    }
    return vars
  }, [config])

  const contextValue = useMemo<ChartContextValue>(() => ({ config, chartId }), [config, chartId])

  return (
    <ChartContext.Provider value={contextValue}>
      <div
        data-slot="chart"
        data-chart={chartId}
        className={cn('w-full min-w-0 text-xs text-muted-foreground', className)}
        style={{ ...cssVariables, ...style } as CSSProperties}
        {...props}
      >
        {children}
      </div>
    </ChartContext.Provider>
  )
}

export interface ChartTooltipContentProps<
  TDatum = unknown,
  TXValue extends ChartValue = ChartValue,
  TYValue extends ChartValue = ChartValue,
> {
  context: ChartTooltipBodyRenderContext<TDatum, TXValue, TYValue>
  config?: ChartConfig
  indicator?: 'dot' | 'line'
  hideLabel?: boolean
  formatValue?: (value: string, label: string) => ReactNode
}

// TanStack measures the portal again one frame after React mounts its body.
// Let that correction snap, including when reusing a previously hidden portal.
function enableTooltipMotion(card: HTMLDivElement | null) {
  const portal = card?.closest('.ts-chart-tooltip')
  if (!portal || typeof requestAnimationFrame === 'undefined') {
    return
  }
  let frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => portal.setAttribute('data-positioned', ''))
  })
  return () => {
    cancelAnimationFrame(frame)
    portal.removeAttribute('data-positioned')
  }
}

const tooltipCard =
  'rounded-xl border border-border/80 bg-popover/90 p-2 text-xs text-popover-foreground tabular-nums backdrop-blur-md'

export function ChartTooltipContent<
  TDatum = unknown,
  TXValue extends ChartValue = ChartValue,
  TYValue extends ChartValue = ChartValue,
>({
  context,
  config: configProp,
  indicator = 'dot',
  hideLabel = false,
  formatValue,
}: ChartTooltipContentProps<TDatum, TXValue, TYValue>) {
  const chartContext = useContext(ChartContext)
  const chartContent = useIntlayer('shared-ui-chart')
  const config = configProp ?? chartContext?.config

  if (typeof context.content === 'string') {
    return (
      <div
        ref={enableTooltipMotion}
        className={cn(styles.tooltip, tooltipCard, 'min-w-32 px-3')}
      >
        {context.content}
      </div>
    )
  }

  const { title, rows } = context.content
  const showHeader = (!hideLabel && Boolean(title)) || context.pinned
  if (!showHeader && rows.length === 0) {
    return null
  }

  return (
    <div
      ref={enableTooltipMotion}
      className={cn(styles.tooltip, tooltipCard, 'min-w-48')}
    >
      {showHeader && (
        <div
          className={cn(
            'flex items-center justify-between gap-3 px-1.5 py-1',
            rows.length > 0 && 'mb-1 border-b border-border/60 pb-2',
          )}
        >
          {!hideLabel && title ? (
            <span className="font-semibold tracking-tight text-foreground">{title}</span>
          ) : (
            <span />
          )}
          {context.pinned && (
            <button
              type="button"
              onClick={context.dismiss}
              aria-label={chartContent.closeTooltip.value}
              className="-mr-1 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-safe:transition-colors"
            >
              <XIcon className="size-3.5" />
            </button>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <div className="grid gap-0.5">
          {rows.map((row, index) => {
            const matchedConfig = config?.[row.label]
            const displayLabel = matchedConfig?.label ?? row.label
            const swatchColor = row.color ?? matchedConfig?.color
            const displayValue = formatValue ? formatValue(row.value, row.label) : row.value

            return (
              <div
                key={`${row.label}-${index}`}
                data-active={row.active ? 'true' : 'false'}
                className={cn(
                  'flex items-center justify-between gap-5 rounded-lg px-2 py-1.5 motion-safe:transition-colors',
                  row.active && 'bg-accent/70',
                )}
              >
                <span className="flex min-w-0 items-center gap-2.5 text-muted-foreground">
                  {swatchColor && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'shrink-0',
                        indicator === 'dot'
                          ? 'size-2 rounded-full shadow-[0_0_0_3px_color-mix(in_srgb,currentColor_14%,transparent)]'
                          : 'h-3.5 w-1 rounded-full',
                      )}
                      style={{ backgroundColor: swatchColor, color: swatchColor }}
                    />
                  )}
                  <span className={cn('truncate', row.active && 'font-medium text-foreground')}>
                    {displayLabel}
                  </span>
                </span>
                <span className="shrink-0 text-right font-semibold text-foreground tabular-nums">
                  {displayValue}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export interface ChartLegendProps {
  config?: ChartConfig
  keys?: ReadonlyArray<string>
  activeKeys?: ReadonlySet<string>
  onToggleKey?: (key: string) => void
  values?: Partial<Record<string, ReactNode>>
  layout?: 'horizontal' | 'vertical'
  className?: string
}

export function ChartLegend({
  config: configProp,
  keys,
  activeKeys,
  onToggleKey,
  values,
  layout = 'horizontal',
  className,
}: ChartLegendProps) {
  const chartContext = useContext(ChartContext)
  const config = configProp ?? chartContext?.config ?? {}
  const entries = (keys ?? Object.keys(config))
    .filter((key) => Boolean(config[key]))
    .map((key, index) => ({
      key,
      item: config[key],
      color: getChartSeriesColor(config, key, index),
    }))

  if (entries.length === 0) {
    return null
  }

  return (
    <div
      data-slot="chart-legend"
      role="list"
      className={cn(
        layout === 'horizontal'
          ? 'flex flex-wrap items-center gap-x-4 gap-y-1.5'
          : 'flex flex-col gap-2',
        className,
      )}
    >
      {entries.map(({ key, item, color }) => {
        const isActive = activeKeys ? activeKeys.has(key) : true
        const Icon = item.icon
        const value = values?.[key]

        if (onToggleKey) {
          return (
            <div
              key={key}
              role="listitem"
            >
              <button
                type="button"
                aria-pressed={isActive}
                onClick={() => onToggleKey(key)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs transition-[opacity,color,background-color,scale] duration-150 hover:bg-muted active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60',
                  isActive ? 'text-foreground' : 'text-muted-foreground opacity-50',
                )}
              >
                {Icon ? (
                  <Icon className="size-3.5 shrink-0" />
                ) : (
                  <span
                    aria-hidden="true"
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                )}
                <span>{item.label}</span>
                {value !== undefined && (
                  <span className="font-medium text-foreground tabular-nums">{value}</span>
                )}
              </button>
            </div>
          )
        }

        return (
          <div
            key={key}
            role="listitem"
            className={cn(
              'flex items-center gap-2 text-xs',
              layout === 'vertical' ? 'justify-between' : 'inline-flex',
            )}
          >
            <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
              {Icon ? (
                <Icon className="size-3.5 shrink-0" />
              ) : (
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: color }}
                />
              )}
              <span className="truncate text-foreground">{item.label}</span>
            </span>
            {value !== undefined && (
              <span className="shrink-0 font-medium text-foreground tabular-nums">{value}</span>
            )}
          </div>
        )
      })}
    </div>
  )
}

interface EntranceTarget {
  svg: SVGSVGElement
  left: number
  bottom: number
}

function playEntrance({ svg, left, bottom }: EntranceTarget) {
  svg.parentElement?.classList.add(styles.enter)
  for (const group of svg.querySelectorAll('.ts-chart__bar')) {
    const horizontal = group.classList.contains('ts-chart__bar-x')
    const origin = horizontal ? `${left}px 0px` : `0px ${bottom}px`
    const bounds = svg.getBoundingClientRect()
    const axis = horizontal ? bounds.top : bounds.left
    const length = horizontal ? bounds.height : bounds.width
    const shapes = Array.from(group.querySelectorAll('path, rect'))
    const delays = shapes.map((shape, index) => {
      // Stack segments sharing a category must grow from the same axis together.
      const box = shape.getBoundingClientRect()
      const position = horizontal ? box.top : box.left
      return length ? (220 * (position - axis)) / length : index * 36
    })
    shapes.forEach((shape, index) => {
      shape.animate?.(
        [
          { transformOrigin: origin, transform: horizontal ? 'scaleX(0)' : 'scaleY(0)' },
          { transformOrigin: origin, transform: 'scale(1)' },
        ],
        {
          duration: 720,
          delay: delays[index],
          easing: 'cubic-bezier(0.22, 0.75, 0.25, 1)',
          fill: 'backwards',
        },
      )
    })
  }
  svg.querySelectorAll('.ts-chart__dot circle').forEach((dot, index) => {
    dot.animate?.([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], {
      duration: 620,
      delay: Math.min(index * 48, 320),
      easing: 'cubic-bezier(0.32, 1.65, 0.48, 1)',
      fill: 'backwards',
    })
  })
  svg.querySelectorAll('.ts-chart__rect rect').forEach((cell, index) => {
    cell.animate?.(
      [
        { opacity: 0, transform: 'scale(0.9)' },
        { opacity: 1, transform: 'scale(1)' },
      ],
      {
        duration: 540,
        delay: Math.min(index * 22, 320),
        easing: 'cubic-bezier(0.22, 0.75, 0.25, 1)',
        fill: 'backwards',
      },
    )
  })
  svg.querySelectorAll('.ts-chart__link path').forEach((linkPath, index) => {
    linkPath.animate?.([{ opacity: 0 }, { opacity: 1 }], {
      duration: 640,
      delay: Math.min(80 + index * 32, 340),
      easing: 'cubic-bezier(0.22, 0.75, 0.25, 1)',
      fill: 'backwards',
    })
  })
}

function slideCrosshair(svg: SVGSVGElement, deltaX: number) {
  const rule = svg.querySelector('.ts-chart__crosshair-rule--x')
  if (!rule || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return
  }

  // Retarget from the current visual position during rapid pointer movement.
  const remaining = Number.parseFloat(getComputedStyle(rule).translate) || 0
  const frames = [{ translate: `${deltaX + remaining}px` }, { translate: '0px' }]
  const timing = { duration: 150, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
  rule.animate?.(frames, timing)
  for (const dot of svg.querySelectorAll('.ts-chart__focus-layer[visibility="visible"] circle')) {
    dot.animate?.(frames, timing)
  }
}

export interface TanStackChartProps<
  TDatum = unknown,
  TXValue extends ChartValue = ChartValue,
  TYValue extends ChartValue = ChartValue,
> extends TanStackTooltipChartProps<TDatum, TXValue, TYValue> {
  tooltipIndicator?: 'dot' | 'line'
  hideTooltipLabel?: boolean
  formatTooltipValue?: (value: string, label: string) => ReactNode
}

export function TanStackChart<
  TDatum,
  TXValue extends ChartValue = ChartValue,
  TYValue extends ChartValue = ChartValue,
>({
  initialWidth = 640,
  className,
  idPrefix,
  tooltipIndicator = 'dot',
  hideTooltipLabel = false,
  formatTooltipValue,
  renderTooltipBody,
  onRender,
  onFocusChange,
  ...props
}: TanStackChartProps<TDatum, TXValue, TYValue>) {
  const chartContext = useContext(ChartContext)

  const target = useRef<EntranceTarget | null>(null)
  const previousX = useRef<number | undefined>(undefined)
  const animated = Boolean(props.definition.svgAnimation)
  useLayoutEffect(() => {
    const svg = target.current?.svg
    if (!animated || !svg || typeof IntersectionObserver === 'undefined') {
      return
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (reduced.matches) {
      return
    }
    // Keep the first paint from flashing the completed chart before observation.
    const surface = svg.parentElement
    surface?.classList.add(styles.pending)
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect()
        surface?.classList.remove(styles.pending)
        if (target.current && !reduced.matches) {
          playEntrance(target.current)
        }
      }
    })
    observer.observe(svg)
    return () => {
      observer.disconnect()
      surface?.classList.remove(styles.pending, styles.enter)
    }
  }, [animated])

  return (
    <TanStackTooltipChart
      onFocusChange={(point) => {
        const svg = target.current?.svg
        const marks = svg?.querySelector('.ts-chart__marks')
        const fromX = previousX.current
        previousX.current = point?.x
        if (svg && point && fromX !== undefined && point.x !== fromX) {
          slideCrosshair(svg, fromX - point.x)
        }
        marks?.querySelector('[data-chart-active]')?.removeAttribute('data-chart-active')
        if (point && marks) {
          marks
            .querySelector(`[data-ts-key="${CSS.escape(point.key)}"]`)
            ?.setAttribute('data-chart-active', '')
        }
        onFocusChange?.(point)
      }}
      onRender={(context) => {
        const { x, y, height } = context.scene.chart
        target.current = { svg: context.svg, left: x, bottom: y + height }
        onRender?.(context)
      }}
      initialWidth={initialWidth}
      idPrefix={idPrefix ?? chartContext?.chartId}
      className={cn('block w-full min-w-0', styles.chart, className)}
      renderTooltipBody={
        renderTooltipBody ??
        ((context) => (
          <ChartTooltipContent
            context={context}
            config={chartContext?.config}
            indicator={tooltipIndicator}
            hideLabel={hideTooltipLabel}
            formatValue={formatTooltipValue}
          />
        ))
      }
      {...props}
    />
  )
}
