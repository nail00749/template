import { useMemo } from 'react'
import { defineChart } from '@tanstack/charts'
import { sunburst } from '@tanstack/charts/hierarchy/sunburst'
import { treemap } from '@tanstack/charts/hierarchy/treemap'
import { polar } from '@tanstack/charts/polar'
import { tooltip } from '@tanstack/charts/tooltip'
import { portal } from '@tanstack/charts/tooltip/portal'
import { useIntlayer } from 'react-intlayer'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { CHART_TOOLTIP_CLASS, ChartContainer, ChartLegend, TanStackChart } from '@/shared/ui/chart'
import {
  CHART_ANIMATION,
  HIERARCHY_CONFIG,
  type HierarchyItemRow,
} from '../model/ui-kit-charts-config'

export interface UiKitHierarchyChartsProps {
  hierarchy: readonly HierarchyItemRow[]
}

const HIERARCHY_DOMAIN = ['Legal', 'Finance', 'Marketing', 'Executive', 'Ops']
const HIERARCHY_RANGE = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
]

export function UiKitHierarchyCharts({ hierarchy }: UiKitHierarchyChartsProps) {
  const content = useIntlayer('ui-kit-page')

  const treemapDefinition = useMemo(() => {
    return defineChart({
      marks: [
        treemap(hierarchy, {
          id: 'uikit-treemap',
          path: 'path',
          delimiter: '/',
          value: 'value',
          paddingInner: 5,
          paddingOuter: 2,
          radius: 7,
          color: (node) => node.data?.group ?? node.ancestorIds[1] ?? node.name,
          label: (node) => node.name,
          labelFill: '#ffffff',
          labelFontSize: 11,
          labelFontWeight: 600,
        }),
      ],
      scales: { x: null, y: null },
      guides: false,
      margin: 4,
      color: {
        domain: HIERARCHY_DOMAIN,
        range: HIERARCHY_RANGE,
      },
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        anchor: 'pointer',
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points) => {
          const node = points[0]?.datum
          if (!node) {
            return { rows: [] }
          }
          const group = node.data?.group ?? node.ancestorIds[1] ?? node.name
          return {
            title: `${group} / ${node.name}`,
            rows: [
              {
                label: group,
                value: `${node.value} шабл.`,
                color: HIERARCHY_CONFIG[group]?.color ?? 'var(--chart-1)',
                active: true,
              },
            ],
          }
        },
      },
    })
  }, [hierarchy])

  const sunburstTotal = useMemo(
    () => hierarchy.reduce((sum, item) => sum + item.value, 0),
    [hierarchy],
  )

  const sunburstDefinition = useMemo(() => {
    return defineChart({
      marks: [
        polar({
          inset: 6,
          radiusRatio: 0.9,
          marks: [
            sunburst(hierarchy, {
              id: 'uikit-sunburst',
              path: 'path',
              delimiter: '/',
              value: 'value',
              innerRadius: ({ radius }) => radius * 0.28,
              ringPadding: 2,
              color: (node) => node.branchId ?? node.data?.group ?? node.name,
              stroke: 'var(--background)',
              strokeWidth: 1.5,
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
        domain: HIERARCHY_DOMAIN,
        range: HIERARCHY_RANGE,
      },
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        anchor: 'pointer',
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points) => {
          const node = points[0]?.datum
          if (!node) {
            return { rows: [] }
          }
          const branch = node.branchId ?? node.data?.group ?? node.name
          const share = Math.round((node.value / Math.max(1, sunburstTotal)) * 100)
          return {
            title: node.depth > 1 ? `${branch} · ${node.name}` : node.name,
            rows: [
              {
                label: branch,
                value: `${node.value} (${share}%)`,
                color: HIERARCHY_CONFIG[branch]?.color ?? 'var(--chart-1)',
                active: true,
              },
            ],
          }
        },
      },
    })
  }, [hierarchy, sunburstTotal])

  return (
    <>
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-base">{content.sectionChartsTreemap}</CardTitle>
            <CardDescription>{content.chartsTreemapSubtitle}</CardDescription>
          </div>
          <ChartLegend
            config={HIERARCHY_CONFIG}
            keys={HIERARCHY_DOMAIN}
          />
        </CardHeader>
        <CardContent>
          <ChartContainer
            id="uikit-treemap"
            config={HIERARCHY_CONFIG}
          >
            <TanStackChart
              definition={treemapDefinition}
              height={230}
              initialWidth={560}
              ariaLabel="Иерархия шаблонов по отделам"
            />
          </ChartContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-base">{content.sectionChartsSunburst}</CardTitle>
            <CardDescription>{content.chartsSunburstSubtitle}</CardDescription>
          </div>
          <ChartLegend
            config={HIERARCHY_CONFIG}
            keys={HIERARCHY_DOMAIN}
          />
        </CardHeader>
        <CardContent>
          <ChartContainer
            id="uikit-sunburst"
            config={HIERARCHY_CONFIG}
            className="relative"
          >
            <TanStackChart
              definition={sunburstDefinition}
              height={230}
              initialWidth={560}
              ariaLabel="Многоуровневая структура долей"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
            >
              <span className="text-lg font-semibold tabular-nums text-foreground">
                {sunburstTotal}
              </span>
              <span className="text-[10px] font-medium text-muted-foreground">Всего</span>
            </div>
          </ChartContainer>
        </CardContent>
      </Card>
    </>
  )
}
