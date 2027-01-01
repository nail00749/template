import { useMemo, useRef, useState } from 'react'
import { areaY, barY, defineChart, lineY } from '@tanstack/charts'
import { crosshair } from '@tanstack/charts/crosshair'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { scaleOrdinal } from '@tanstack/charts/scales/ordinal'
import { scalePoint } from '@tanstack/charts/scales/point'
import { tooltip } from '@tanstack/charts/tooltip'
import { portal } from '@tanstack/charts/tooltip/portal'
import { useIntlayer } from 'react-intlayer'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import {
  CHART_TOOLTIP_CLASS,
  ChartContainer,
  ChartLegend,
  monotoneXCurve,
  TanStackChart,
} from '@/shared/ui/chart'
import {
  ACTIVITY_CONFIG,
  CHART_ANIMATION,
  DEPT_CONFIG,
  MONTHS,
  SERIES_COLORS,
  SERIES_ORDER,
  type ActivityPoint,
  type DemoSeriesKey,
  type DeptBarRow,
} from '../model/ui-kit-charts-config'

export interface UiKitAreaBarChartsProps {
  activity: readonly ActivityPoint[]
  depts: readonly DeptBarRow[]
}

export function UiKitAreaBarCharts({ activity, depts }: UiKitAreaBarChartsProps) {
  const content = useIntlayer('ui-kit-page')
  const [activeSeries, setActiveSeries] = useState<ReadonlySet<DemoSeriesKey>>(
    () => new Set<DemoSeriesKey>(['generated', 'exported']),
  )
  const previousSeries = useRef(activeSeries)

  const toggleSeries = (key: string) => {
    if (key !== 'generated' && key !== 'exported') {
      return
    }
    setActiveSeries((prev) => {
      const next = new Set(prev)
      if (next.has(key)) {
        if (next.size > 1) {
          next.delete(key)
        }
      } else {
        next.add(key)
      }
      return next
    })
  }

  const areaDefinition = useMemo(() => {
    const orderedActive = SERIES_ORDER.filter((series) => activeSeries.has(series))
    const visibleRows = activity.filter((row) => activeSeries.has(row.series))

    const areaMarks = orderedActive.map((series) =>
      areaY(
        visibleRows.filter((row) => row.series === series),
        {
          id: `uikit-area-${series}`,
          x: 'month',
          y1: 0,
          y2: 'value',
          fill: `url(#uikit-chart-grad-${series})`,
          curve: monotoneXCurve,
        },
      ),
    )

    const lineMark = lineY(visibleRows, {
      id: 'uikit-activity-lines',
      x: 'month',
      y: 'value',
      z: 'series',
      color: 'series',
      strokeWidth: 2,
      curve: monotoneXCurve,
    })

    return defineChart({
      marks: [...areaMarks, lineMark, crosshair({ x: true, y: false })],
      scales: {
        x: { scale: () => scalePoint<string>().domain(MONTHS).padding(0.18) },
        y: { scale: () => scaleLinear().domain([0, 130]), grid: true },
      },
      color: {
        scale: () =>
          scaleOrdinal<string, string>()
            .domain([...SERIES_ORDER])
            .range(SERIES_ORDER.map((series) => SERIES_COLORS[series])),
      },
      gradients: SERIES_ORDER.map((series) => ({
        id: `uikit-chart-grad-${series}`,
        x1: 0,
        y1: 0,
        x2: 0,
        y2: 1,
        stops: [
          { offset: 0, color: SERIES_COLORS[series], opacity: 0.28 },
          { offset: 1, color: SERIES_COLORS[series], opacity: 0.02 },
        ],
      })),
      clip: true,
      focus: 'group-x',
      maxFocusDistance: Number.POSITIVE_INFINITY,
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        anchor: 'group-center',
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points, context) => {
          const seen = new Map<DemoSeriesKey, { value: number; color: string; active: boolean }>()
          for (const point of points) {
            const series = point.datum.series
            const existing = seen.get(series)
            const isPrimary = context.primaryPoint?.key === point.key
            if (!existing || isPrimary) {
              seen.set(series, {
                value: point.datum.value,
                color: SERIES_COLORS[series],
                active: isPrimary,
              })
            }
          }
          return {
            title: String(points[0]?.datum.month ?? ''),
            rows: orderedActive.flatMap((series) => {
              const entry = seen.get(series)
              if (!entry) {
                return []
              }
              return [
                {
                  label: series,
                  value: String(entry.value),
                  color: entry.color,
                  active: entry.active,
                },
              ]
            }),
          }
        },
      },
    })
  }, [activeSeries, activity])

  const barDefinition = useMemo(() => {
    return defineChart({
      marks: [
        barY(depts, {
          id: 'uikit-dept-bar',
          x: 'dept',
          y: 'count',
          key: 'id',
          fill: 'var(--color-count)',
          radius: { end: 6 },
        }),
      ],
      scales: {
        x: { scale: () => scaleBand<string>().padding(0.28) },
        y: { scale: () => scaleLinear().domain([0, 75]), grid: true },
      },
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points) => ({
          title: String(points[0]?.datum.dept ?? ''),
          rows: points.map((point) => ({
            label: 'count',
            value: String(point.datum.count),
            color: 'var(--chart-3)',
            active: true,
          })),
        }),
      },
    })
  }, [depts])

  return (
    <>
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-base">{content.sectionChartsArea}</CardTitle>
            <CardDescription>{content.chartsAreaSubtitle}</CardDescription>
          </div>
          <ChartLegend
            config={ACTIVITY_CONFIG}
            keys={SERIES_ORDER}
            activeKeys={activeSeries}
            onToggleKey={toggleSeries}
          />
        </CardHeader>
        <CardContent>
          <ChartContainer
            id="uikit-activity"
            config={ACTIVITY_CONFIG}
          >
            <TanStackChart
              definition={areaDefinition}
              onRender={({ svg, scene }) => {
                const previous = previousSeries.current
                previousSeries.current = activeSeries
                if (
                  previous === activeSeries ||
                  window.matchMedia('(prefers-reduced-motion: reduce)').matches
                ) {
                  return
                }

                // TanStack retains exiting groups during its opacity tween.
                const origin = `0px ${scene.chart.y + scene.chart.height}px`
                for (const series of SERIES_ORDER) {
                  const visible = activeSeries.has(series)
                  if (visible === previous.has(series)) {
                    continue
                  }
                  const selector = `.ts-chart__area[data-ts-key="uikit-area-${series}"], .ts-chart__line[data-ts-key$=":${series}"]`
                  for (const group of svg.querySelectorAll(selector)) {
                    const running = group
                      .getAnimations()
                      .find((animation) => animation.id === 'series')
                    if (running) {
                      running.reverse()
                      continue
                    }
                    group.animate(
                      [
                        { transformOrigin: origin, transform: 'scaleY(0)' },
                        { transformOrigin: origin, transform: 'scaleY(1)' },
                      ],
                      {
                        id: 'series',
                        duration: CHART_ANIMATION.duration,
                        direction: visible ? 'normal' : 'reverse',
                        easing: 'ease-in-out',
                      },
                    )
                  }
                }
              }}
              height={230}
              initialWidth={560}
              tooltipIndicator="line"
              ariaLabel="Динамика генерации и экспорта"
            />
          </ChartContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{content.sectionChartsBar}</CardTitle>
          <CardDescription>{content.chartsBarSubtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer
            id="uikit-departments"
            config={DEPT_CONFIG}
          >
            <TanStackChart
              definition={barDefinition}
              height={230}
              initialWidth={560}
              ariaLabel="Шаблоны по отделам"
            />
          </ChartContainer>
        </CardContent>
      </Card>
    </>
  )
}
