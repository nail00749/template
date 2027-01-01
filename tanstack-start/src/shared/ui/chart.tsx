import { useContext, useLayoutEffect, useRef } from 'react'
import type { ChartValue } from '@tanstack/charts'
import {
  Chart as TanStackTooltipChart,
  type ChartProps as TanStackTooltipChartProps,
} from '@tanstack/charts/react/tooltip'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import styles from './chart.module.css'
import { playEntrance, slideCrosshair, type EntranceTarget } from './chart/chart-animation'
import {
  CHART_TOOLTIP_CLASS,
  ChartContainer,
  ChartContext,
  getChartSeriesColor,
  useChart,
  type ChartConfig,
  type ChartContainerProps,
  type ChartSeriesConfig,
} from './chart/chart-context'
import { monotoneXCurve } from './chart/chart-curve'
import { ChartLegend, type ChartLegendProps } from './chart/chart-legend'
import { ChartTooltipContent, type ChartTooltipContentProps } from './chart/chart-tooltip'

export {
  CHART_TOOLTIP_CLASS,
  ChartContainer,
  ChartLegend,
  ChartTooltipContent,
  getChartSeriesColor,
  monotoneXCurve,
  useChart,
  type ChartConfig,
  type ChartContainerProps,
  type ChartLegendProps,
  type ChartSeriesConfig,
  type ChartTooltipContentProps,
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
