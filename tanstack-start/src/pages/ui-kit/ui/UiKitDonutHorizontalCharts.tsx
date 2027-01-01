import { useMemo } from 'react'
import { barX, defineChart } from '@tanstack/charts'
import { pie, polar, radialArc } from '@tanstack/charts/polar'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { tooltip } from '@tanstack/charts/tooltip'
import { portal } from '@tanstack/charts/tooltip/portal'
import { useIntlayer } from 'react-intlayer'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { CHART_TOOLTIP_CLASS, ChartContainer, ChartLegend, TanStackChart } from '@/shared/ui/chart'
import {
  CHART_ANIMATION,
  DONUT_CONFIG,
  TOP_CONFIG,
  type DonutSlice,
  type TopTemplateRow,
} from '../model/ui-kit-charts-config'

export interface UiKitDonutHorizontalChartsProps {
  donut: readonly DonutSlice[]
  topTemplates: readonly TopTemplateRow[]
}

export function UiKitDonutHorizontalCharts({
  donut,
  topTemplates,
}: UiKitDonutHorizontalChartsProps) {
  const content = useIntlayer('ui-kit-page')

  const donutTotal = useMemo(() => donut.reduce((sum, item) => sum + item.count, 0), [donut])

  const donutDefinition = useMemo(() => {
    const slices = pie(donut, { value: 'count', gapAngle: 0.035 })

    return defineChart({
      marks: [
        polar({
          inset: 6,
          radiusRatio: 0.88,
          marks: [
            radialArc(slices, {
              innerRadius: ({ radius }) => radius * 0.62,
              cornerRadius: 5,
              color: 'id',
              key: 'id',
            }),
          ],
          scales: {
            angle: null,
            radius: null,
          },
        }),
      ],
      scales: { x: null, y: null },
      color: {
        domain: donut.map((item) => item.id),
        range: donut.map((item) => item.color),
      },
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        anchor: 'pointer',
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points) => {
          const slice = points[0]?.datum
          if (!slice || !('count' in slice)) {
            return { rows: [] }
          }
          return {
            title: slice.label,
            rows: [
              {
                label: slice.id,
                value: `${slice.count} (${Math.round((slice.count / Math.max(1, donutTotal)) * 100)}%)`,
                color: slice.color,
                active: true,
              },
            ],
          }
        },
      },
    })
  }, [donut, donutTotal])

  const horizontalDefinition = useMemo(() => {
    return defineChart({
      marks: [
        barX(topTemplates, {
          id: 'uikit-top-barx',
          x: 'runs',
          y: 'name',
          key: 'id',
          fill: 'var(--color-runs)',
          radius: { end: 6 },
          maxThickness: 22,
        }),
      ],
      scales: {
        x: { scale: () => scaleLinear().domain([0, 200]), grid: true },
        y: {
          scale: () =>
            scaleBand<string>()
              .domain(topTemplates.map((row) => row.name))
              .padding(0.28),
        },
      },
      focus: 'nearest-y',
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
            title: row.name,
            rows: [
              { label: 'runs', value: String(row.runs), color: 'var(--chart-1)', active: true },
            ],
          }
        },
      },
    })
  }, [topTemplates])

  return (
    <>
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-base">{content.sectionChartsDonut}</CardTitle>
            <CardDescription>{content.chartsDonutSubtitle}</CardDescription>
          </div>
          <ChartLegend
            config={DONUT_CONFIG}
            keys={['legal', 'finance', 'marketing', 'executive']}
          />
        </CardHeader>
        <CardContent>
          <ChartContainer
            id="uikit-donut"
            config={DONUT_CONFIG}
            className="relative"
          >
            <TanStackChart
              definition={donutDefinition}
              height={230}
              initialWidth={560}
              ariaLabel="Распределение по отделам"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
            >
              <span className="text-2xl font-semibold tabular-nums text-foreground">
                {donutTotal}
              </span>
              <span className="text-[11px] font-medium text-muted-foreground">Всего</span>
            </div>
          </ChartContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{content.sectionChartsHorizontal}</CardTitle>
          <CardDescription>{content.chartsHorizontalSubtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer
            id="uikit-horizontal"
            config={TOP_CONFIG}
          >
            <TanStackChart
              definition={horizontalDefinition}
              height={230}
              initialWidth={560}
              ariaLabel="Топ шаблонов"
            />
          </ChartContainer>
        </CardContent>
      </Card>
    </>
  )
}
