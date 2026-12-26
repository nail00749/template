import { useMemo } from 'react'
import { areaY, defineChart, lineY } from '@tanstack/charts'
import { crosshair } from '@tanstack/charts/crosshair'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { scaleOrdinal } from '@tanstack/charts/scales/ordinal'
import { scalePoint } from '@tanstack/charts/scales/point'
import { tooltip } from '@tanstack/charts/tooltip'
import { portal } from '@tanstack/charts/tooltip/portal'
import { useIntlayer } from 'react-intlayer'
import type { AppLocale } from '@/shared/lib/i18n'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import {
  CHART_TOOLTIP_CLASS,
  ChartContainer,
  ChartLegend,
  monotoneXCurve,
  TanStackChart,
  type ChartConfig,
} from '@/shared/ui/chart'
import type { ActivityRow, ActivitySeriesKey } from '../model/dashboard-data'

const SERIES_ORDER: readonly ActivitySeriesKey[] = ['generated', 'exported', 'reviewed']

const SERIES_COLORS: Record<ActivitySeriesKey, string> = {
  generated: 'var(--chart-1)',
  exported: 'var(--chart-2)',
  reviewed: 'var(--chart-3)',
}

interface ActivityAreaChartProps {
  rows: readonly ActivityRow[]
  xDomain: readonly string[]
  locale: AppLocale
  activeSeries: ReadonlySet<ActivitySeriesKey>
  onToggleSeries: (series: ActivitySeriesKey) => void
}

export function ActivityAreaChart({
  rows,
  xDomain,
  locale,
  activeSeries,
  onToggleSeries,
}: ActivityAreaChartProps) {
  const content = useIntlayer('dashboard-page')

  const config = useMemo<ChartConfig>(
    () => ({
      generated: { label: content.seriesGenerated.value, color: SERIES_COLORS.generated },
      exported: { label: content.seriesExported.value, color: SERIES_COLORS.exported },
      reviewed: { label: content.seriesReviewed.value, color: SERIES_COLORS.reviewed },
    }),
    [content.seriesExported.value, content.seriesGenerated.value, content.seriesReviewed.value],
  )

  const definition = useMemo(() => {
    const numberFmt = new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US')
    const orderedActive = SERIES_ORDER.filter((series) => activeSeries.has(series))
    const visibleRows = rows.filter((row) => activeSeries.has(row.series))

    const areaMarks = orderedActive.map((series) =>
      areaY(
        visibleRows.filter((row) => row.series === series),
        {
          id: `area-${series}`,
          x: 'label',
          y1: 0,
          y2: 'value',
          fill: `url(#activity-grad-${series})`,
          curve: monotoneXCurve,
        },
      ),
    )

    const lineMark = lineY(visibleRows, {
      id: 'activity-lines',
      x: 'label',
      y: 'value',
      z: 'series',
      color: 'series',
      strokeWidth: 2,
      curve: monotoneXCurve,
    })

    return defineChart({
      marks: [...areaMarks, lineMark, crosshair({ x: true, y: false })],
      scales: {
        x: {
          scale: () => scalePoint<string>().domain(xDomain).padding(0.18),
        },
        y: {
          scale: scaleLinear,
          nice: true,
          grid: true,
          axis: {
            ticks: {
              count: 5,
              format: (value) => numberFmt.format(value),
            },
          },
        },
      },
      color: {
        scale: () =>
          scaleOrdinal<string, string>()
            .domain([...SERIES_ORDER])
            .range(SERIES_ORDER.map((series) => SERIES_COLORS[series])),
      },
      gradients: orderedActive.map((series) => ({
        id: `activity-grad-${series}`,
        x1: 0,
        y1: 0,
        x2: 0,
        y2: 1,
        stops: [
          { offset: 0, color: SERIES_COLORS[series], opacity: 0.22 },
          { offset: 1, color: SERIES_COLORS[series], opacity: 0 },
        ],
      })),
      clip: true,
      focus: 'group-x',
      maxFocusDistance: Number.POSITIVE_INFINITY,
      svgAnimation: true,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        anchor: 'group-center',
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points, context) => {
          const seen = new Map<
            ActivitySeriesKey,
            { value: number; color: string; active: boolean }
          >()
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
            title: String(points[0]?.datum.label ?? ''),
            rows: orderedActive
              .filter((series) => seen.has(series))
              .map((series) => {
                const entry = seen.get(series)!
                return {
                  label: series,
                  value: numberFmt.format(entry.value),
                  color: entry.color,
                  active: entry.active,
                }
              }),
          }
        },
      },
    })
  }, [activeSeries, locale, rows, xDomain])

  return (
    <Card className="shadow-xs">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <CardTitle className="text-base">{content.activityTitle}</CardTitle>
          <CardDescription>{content.activityDescription}</CardDescription>
        </div>

        <ChartLegend
          config={config}
          keys={SERIES_ORDER}
          activeKeys={activeSeries}
          onToggleKey={(key) => {
            if (key === 'generated' || key === 'exported' || key === 'reviewed') {
              onToggleSeries(key)
            }
          }}
        />
      </CardHeader>

      <CardContent>
        <ChartContainer
          id="dashboard-activity"
          config={config}
        >
          <TanStackChart
            definition={definition}
            height={280}
            initialWidth={920}
            tooltipIndicator="line"
            ariaLabel={content.activityTitle.value}
          />
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
