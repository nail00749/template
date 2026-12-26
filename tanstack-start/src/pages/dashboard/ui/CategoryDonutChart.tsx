import { useMemo } from 'react'
import { defineChart } from '@tanstack/charts'
import { pie, polar, radialArc, radialText } from '@tanstack/charts/polar'
import { scaleLinear } from '@tanstack/charts/scales/linear'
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
import type { CategorySlice } from '../model/dashboard-data'

interface CategoryDonutChartProps {
  categories: readonly CategorySlice[]
  totalCount: number
  locale: AppLocale
}

export function CategoryDonutChart({ categories, totalCount, locale }: CategoryDonutChartProps) {
  const content = useIntlayer('dashboard-page')
  const numberFmt = useMemo(
    () => new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US'),
    [locale],
  )

  const config = useMemo<ChartConfig>(() => {
    const entries: ChartConfig = {}
    for (const category of categories) {
      entries[category.id] = {
        label: category.label,
        color: category.color,
      }
    }
    return entries
  }, [categories])

  const legendValues = useMemo(() => {
    const map: Record<string, string> = {}
    for (const category of categories) {
      map[category.id] = `${numberFmt.format(category.count)} (${category.share}%)`
    }
    return map
  }, [categories, numberFmt])

  const definition = useMemo(() => {
    const slices = pie(categories, {
      value: 'count',
      gapAngle: 0.03,
    })
    const totalRow = [{ id: 'total', value: numberFmt.format(totalCount) }] as const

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
            radialText(totalRow, {
              angle: 0,
              radius: 0,
              dy: -4,
              text: (row) => row.value,
              key: 'id',
              fill: 'currentColor',
              fontSize: 22,
              fontWeight: 600,
            }),
            radialText(totalRow, {
              angle: 0,
              radius: 0,
              dy: 14,
              text: () => content.donutCenterLabel.value,
              key: () => 'total-caption',
              fill: 'var(--muted-foreground)',
              fontSize: 11,
              fontWeight: 500,
            }),
          ],
          scales: {
            angle: { scale: scaleLinear().domain([0, 1]) },
            radius: { scale: scaleLinear().domain([0, 1]) },
          },
        }),
      ],
      scales: {
        x: null,
        y: null,
      },
      color: {
        domain: categories.map((item) => item.id),
        range: categories.map((item) => item.color),
      },
      svgAnimation: true,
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
                value: `${numberFmt.format(slice.count)} (${slice.share}%)`,
                color: slice.color,
                active: true,
              },
            ],
          }
        },
      },
    })
  }, [categories, content.donutCenterLabel.value, numberFmt, totalCount])

  return (
    <Card className="shadow-xs lg:col-span-3">
      <CardHeader className="space-y-1">
        <CardTitle className="text-base">{content.categoriesTitle}</CardTitle>
        <CardDescription>{content.categoriesDescription}</CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col justify-between gap-4">
        <ChartContainer
          id="dashboard-categories"
          config={config}
          className="text-foreground"
        >
          <TanStackChart
            definition={definition}
            height={208}
            initialWidth={320}
            hideTooltipLabel
            ariaLabel={content.categoriesTitle.value}
          />
        </ChartContainer>

        <ChartLegend
          config={config}
          layout="vertical"
          values={legendValues}
        />
      </CardContent>
    </Card>
  )
}
