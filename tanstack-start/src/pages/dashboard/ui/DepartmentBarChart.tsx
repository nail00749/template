import { useMemo } from 'react'
import { barY, defineChart, group, stack } from '@tanstack/charts'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { scaleOrdinal } from '@tanstack/charts/scales/ordinal'
import { tooltip } from '@tanstack/charts/tooltip'
import { portal } from '@tanstack/charts/tooltip/portal'
import { useIntlayer } from 'react-intlayer'
import type { AppLocale } from '@/shared/lib/i18n'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import {
  CHART_TOOLTIP_CLASS,
  ChartContainer,
  ChartLegend,
  TanStackChart,
  type ChartConfig,
} from '@/shared/ui/chart'
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import type { DepartmentRow, DepartmentSeriesKey } from '../model/dashboard-data'
import type { DashboardBarMode } from '../model/dashboard-search'

const STATUS_ORDER: readonly DepartmentSeriesKey[] = ['published', 'inReview']

const STATUS_COLORS: Record<DepartmentSeriesKey, string> = {
  published: 'var(--chart-1)',
  inReview: 'var(--chart-2)',
}

interface DepartmentBarChartProps {
  rows: readonly DepartmentRow[]
  xDomain: readonly string[]
  locale: AppLocale
  mode: DashboardBarMode
  onModeChange: (mode: DashboardBarMode) => void
}

export function DepartmentBarChart({
  rows,
  xDomain,
  locale,
  mode,
  onModeChange,
}: DepartmentBarChartProps) {
  const content = useIntlayer('dashboard-page')

  const config = useMemo<ChartConfig>(
    () => ({
      published: { label: content.seriesPublished.value, color: STATUS_COLORS.published },
      inReview: { label: content.seriesInReview.value, color: STATUS_COLORS.inReview },
    }),
    [content.seriesInReview.value, content.seriesPublished.value],
  )

  const definition = useMemo(() => {
    const numberFmt = new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US')

    return defineChart({
      marks: [
        barY(rows, {
          id: 'departments-bar',
          x: 'department',
          y: 'count',
          z: 'status',
          color: 'status',
          key: 'id',
          layout:
            mode === 'stacked' ? stack({ order: [...STATUS_ORDER] }) : group({ padding: 0.18 }),
          radius: { end: 5 },
          maxThickness: mode === 'stacked' ? 42 : 24,
        }),
      ],
      scales: {
        x: {
          scale: () => scaleBand<string>().domain(xDomain).padding(0.28),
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
            .domain([...STATUS_ORDER])
            .range(STATUS_ORDER.map((status) => STATUS_COLORS[status])),
      },
      focus: 'group-x',
      svgAnimation: true,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        anchor: 'group-center',
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points, context) => {
          const byStatus = new Map<DepartmentSeriesKey, { count: number; active: boolean }>()
          for (const point of points) {
            byStatus.set(point.datum.status, {
              count: point.datum.count,
              active: context.primaryPoint?.key === point.key,
            })
          }

          return {
            title: points[0]?.datum.department ?? '',
            rows: STATUS_ORDER.filter((status) => byStatus.has(status)).map((status) => {
              const entry = byStatus.get(status)!
              return {
                label: status,
                value: numberFmt.format(entry.count),
                color: STATUS_COLORS[status],
                active: entry.active,
              }
            }),
          }
        },
      },
    })
  }, [locale, mode, rows, xDomain])

  return (
    <Card className="shadow-xs lg:col-span-4">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <CardTitle className="text-base">{content.departmentsTitle}</CardTitle>
          <CardDescription>{content.departmentsDescription}</CardDescription>
        </div>

        <Tabs
          value={mode}
          onValueChange={(value) => {
            if (value === 'grouped' || value === 'stacked') {
              onModeChange(value)
            }
          }}
        >
          <TabsList
            aria-label={content.barModeAriaLabel.value}
            className="h-8"
          >
            <TabsTrigger
              value="grouped"
              className="px-2.5 text-xs"
            >
              {content.barModeGrouped}
            </TabsTrigger>
            <TabsTrigger
              value="stacked"
              className="px-2.5 text-xs"
            >
              {content.barModeStacked}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>

      <CardContent className="space-y-4">
        <ChartContainer
          id="dashboard-departments"
          config={config}
        >
          <TanStackChart
            definition={definition}
            height={264}
            initialWidth={560}
            ariaLabel={content.departmentsTitle.value}
          />
        </ChartContainer>

        <ChartLegend
          config={config}
          keys={STATUS_ORDER}
        />
      </CardContent>
    </Card>
  )
}
