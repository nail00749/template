import { useMemo } from 'react'
import { barY, defineChart, dot, stackRowsY } from '@tanstack/charts'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { scaleOrdinal } from '@tanstack/charts/scales/ordinal'
import { tooltip } from '@tanstack/charts/tooltip'
import { portal } from '@tanstack/charts/tooltip/portal'
import { useIntlayer } from 'react-intlayer'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { CHART_TOOLTIP_CLASS, ChartContainer, ChartLegend, TanStackChart } from '@/shared/ui/chart'
import {
  CHANNEL_COLORS,
  CHANNEL_ORDER,
  CHART_ANIMATION,
  SCATTER_CONFIG,
  STACKED_CONFIG,
  type ScatterRow,
  type StackedChannelRow,
} from '../model/ui-kit-charts-config'

export interface UiKitStackedScatterChartsProps {
  stacked: readonly StackedChannelRow[]
  scatter: readonly ScatterRow[]
}

const SCATTER_DEPT_COLORS: Record<string, string> = {
  Legal: 'var(--chart-1)',
  Finance: 'var(--chart-2)',
  Marketing: 'var(--chart-3)',
}

export function UiKitStackedScatterCharts({ stacked, scatter }: UiKitStackedScatterChartsProps) {
  const content = useIntlayer('ui-kit-page')

  const stackedDefinition = useMemo(() => {
    const stackedRows = stackRowsY(stacked, {
      x: 'month',
      y: 'value',
      z: 'channel',
    })

    return defineChart({
      marks: [
        barY(stackedRows, {
          id: 'uikit-stacked-bars',
          x: 'month',
          y1: 'y1',
          y2: 'y2',
          color: 'channel',
          key: (row) => `${row.month}-${row.channel}`,
          radius: { end: 4 },
        }),
      ],
      scales: {
        x: { scale: () => scaleBand<string>().padding(0.28) },
        y: { scale: () => scaleLinear().domain([0, 140]), grid: true },
      },
      color: {
        scale: () =>
          scaleOrdinal<string, string>()
            .domain([...CHANNEL_ORDER])
            .range(CHANNEL_ORDER.map((ch) => CHANNEL_COLORS[ch])),
      },
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points) => {
          const row = points[0]?.datum
          if (!row) {
            return { rows: [] }
          }
          return {
            title: row.month,
            rows: [
              {
                label: row.channel,
                value: String(row.value),
                color: CHANNEL_COLORS[row.channel],
                active: true,
              },
            ],
          }
        },
      },
    })
  }, [stacked])

  const scatterDefinition = useMemo(() => {
    return defineChart({
      marks: [
        dot(scatter, {
          id: 'uikit-scatter',
          x: 'slides',
          y: 'latencyMs',
          color: 'dept',
          r: (row) => Math.max(5, Math.min(13, Math.round(row.runs / 10))),
          key: 'id',
          fillOpacity: 0.78,
          strokeWidth: 1.5,
        }),
      ],
      scales: {
        x: { scale: () => scaleLinear().domain([0, 50]), grid: true },
        y: { scale: () => scaleLinear().domain([0, 1300]), grid: true },
      },
      color: {
        scale: () =>
          scaleOrdinal<string, string>()
            .domain(['Legal', 'Finance', 'Marketing'])
            .range(['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)']),
      },
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points) => {
          const row = points[0]?.datum
          if (!row) {
            return { rows: [] }
          }
          return {
            title: `${row.label} (${row.dept})`,
            rows: [
              {
                label: row.dept,
                value: `${row.slides} сл. · ${row.latencyMs} мс · ${row.runs} зап.`,
                color: SCATTER_DEPT_COLORS[row.dept] ?? 'var(--chart-3)',
                active: true,
              },
            ],
          }
        },
      },
    })
  }, [scatter])

  return (
    <>
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-base">{content.sectionChartsStacked}</CardTitle>
            <CardDescription>{content.chartsStackedSubtitle}</CardDescription>
          </div>
          <ChartLegend
            config={STACKED_CONFIG}
            keys={CHANNEL_ORDER}
          />
        </CardHeader>
        <CardContent>
          <ChartContainer
            id="uikit-stacked"
            config={STACKED_CONFIG}
          >
            <TanStackChart
              definition={stackedDefinition}
              height={230}
              initialWidth={560}
              ariaLabel="Накопительный график по каналам"
            />
          </ChartContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-base">{content.sectionChartsScatter}</CardTitle>
            <CardDescription>{content.chartsScatterSubtitle}</CardDescription>
          </div>
          <ChartLegend
            config={SCATTER_CONFIG}
            keys={['Legal', 'Finance', 'Marketing']}
          />
        </CardHeader>
        <CardContent>
          <ChartContainer
            id="uikit-scatter"
            config={SCATTER_CONFIG}
          >
            <TanStackChart
              definition={scatterDefinition}
              height={230}
              initialWidth={560}
              ariaLabel="Слайды против времени генерации"
            />
          </ChartContainer>
        </CardContent>
      </Card>
    </>
  )
}
