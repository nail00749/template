import { useMemo } from 'react'
import { barX, defineChart } from '@tanstack/charts'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { tooltip } from '@tanstack/charts/tooltip'
import { portal } from '@tanstack/charts/tooltip/portal'
import { useIntlayer } from 'react-intlayer'
import type { AppLocale } from '@/shared/lib/i18n'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import {
  CHART_TOOLTIP_CLASS,
  ChartContainer,
  TanStackChart,
  type ChartConfig,
} from '@/shared/ui/chart'
import type { TopTemplateRow } from '../model/dashboard-data'

interface TopTemplatesBarChartProps {
  rows: readonly TopTemplateRow[]
  locale: AppLocale
}

export function TopTemplatesBarChart({ rows, locale }: TopTemplatesBarChartProps) {
  const content = useIntlayer('dashboard-page')

  const config = useMemo<ChartConfig>(
    () => ({
      runs: {
        label: content.generationsUnit.value,
        color: 'var(--chart-1)',
      },
    }),
    [content.generationsUnit.value],
  )

  const definition = useMemo(() => {
    const numberFmt = new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US')

    return defineChart({
      marks: [
        barX(rows, {
          id: 'top-templates-bar',
          x: 'runs',
          y: 'name',
          key: 'id',
          fill: 'var(--color-runs)',
          radius: { end: 6 },
          maxThickness: 22,
        }),
      ],
      scales: {
        x: {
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
        y: {
          scale: () =>
            scaleBand<string>()
              .domain(rows.map((row) => row.name))
              .padding(0.28),
        },
      },
      focus: 'nearest-y',
      svgAnimation: true,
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
              {
                label: 'runs',
                value: numberFmt.format(row.runs),
                color: 'var(--chart-1)',
                active: true,
              },
            ],
          }
        },
      },
    })
  }, [locale, rows])

  return (
    <Card className="shadow-xs">
      <CardHeader className="space-y-1">
        <CardTitle className="text-base">{content.topTemplatesTitle}</CardTitle>
        <CardDescription>{content.topTemplatesDescription}</CardDescription>
      </CardHeader>

      <CardContent>
        <ChartContainer
          id="dashboard-top-templates"
          config={config}
        >
          <TanStackChart
            definition={definition}
            height={240}
            initialWidth={920}
            ariaLabel={content.topTemplatesTitle.value}
          />
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
