import { useMemo } from 'react'
import { defineChart, dot, link, rect, text } from '@tanstack/charts'
import { treeLayout } from '@tanstack/charts/hierarchy/tree'
import { sankeyDiagram } from '@tanstack/charts/network/sankey'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { tooltip } from '@tanstack/charts/tooltip'
import { portal } from '@tanstack/charts/tooltip/portal'
import { useIntlayer } from 'react-intlayer'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { CHART_TOOLTIP_CLASS, ChartContainer, ChartLegend, TanStackChart } from '@/shared/ui/chart'
import {
  CHART_ANIMATION,
  getSankeyStageColor,
  HIERARCHY_CONFIG,
  horizontalBezierCurve,
  SANKEY_NODES,
  SANKEY_STAGE_CONFIG,
  type SankeyLinkRow,
  type TreeNodeRow,
} from '../model/ui-kit-charts-config'

export interface UiKitNetworkChartsProps {
  tree: readonly TreeNodeRow[]
  sankeyLinks: readonly SankeyLinkRow[]
}

const TREE_DEPTH_COLORS: Record<number, string> = {
  0: 'var(--chart-1)',
  1: 'var(--chart-2)',
}

function getTreeNodeAnchor(depth: number, internal: boolean): 'end' | 'middle' | 'start' {
  if (depth === 0) {
    return 'end'
  }
  if (internal) {
    return 'middle'
  }
  return 'start'
}

function getTreeNodeDx(depth: number, internal: boolean): number {
  if (depth === 0) {
    return -12
  }
  if (internal) {
    return 0
  }
  return 12
}

export function UiKitNetworkCharts({ tree, sankeyLinks }: UiKitNetworkChartsProps) {
  const content = useIntlayer('ui-kit-page')

  const treeDefinition = useMemo(() => {
    const layout = treeLayout(tree, {
      id: 'id',
      parentId: 'parentId',
      orientation: 'left',
      nodeSize: [1, 1],
    })

    return defineChart({
      marks: [
        link(layout.links, {
          id: 'uikit-tree-links',
          x1: 'x1',
          y1: 'y1',
          x2: 'x2',
          y2: 'y2',
          key: 'id',
          stroke: 'var(--border)',
          strokeWidth: 1.75,
          curve: horizontalBezierCurve,
        }),
        dot(layout.nodes, {
          id: 'uikit-tree-nodes',
          x: 'x',
          y: 'y',
          key: 'id',
          r: (node) => Math.max(5, Math.min(10, Math.round((node.data?.runs ?? 60) / 30))),
          color: (node) => String(node.depth),
          stroke: 'var(--background)',
          strokeWidth: 2,
        }),
        text(layout.nodes, {
          id: 'uikit-tree-labels',
          x: 'x',
          y: 'y',
          key: 'id',
          text: (node) => node.data?.label ?? node.name,
          fill: 'var(--foreground)',
          fontSize: 11,
          fontWeight: 500,
          anchor: (node) => getTreeNodeAnchor(node.depth, node.internal),
          dx: (node) => getTreeNodeDx(node.depth, node.internal),
          dy: (node) => (node.internal && node.depth > 0 ? -13 : 4),
        }),
      ],
      scales: {
        x: { scale: scaleLinear },
        y: { scale: scaleLinear },
      },
      color: {
        domain: ['0', '1', '2'],
        range: ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)'],
      },
      guides: false,
      margin: { top: 24, right: 76, bottom: 20, left: 68 },
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points) => {
          const item = points[0]?.datum
          if (!item || !('depth' in item) || !item.data) {
            return { rows: [] }
          }
          const color = TREE_DEPTH_COLORS[item.depth] ?? 'var(--chart-3)'
          return {
            title: item.data.label,
            rows: [
              {
                label: `Уровень ${item.depth + 1}`,
                value: `${item.data.runs} запусков`,
                color,
                active: true,
              },
            ],
          }
        },
      },
    })
  }, [tree])

  const sankeyDefinition = useMemo(() => {
    return defineChart({
      marks: [
        sankeyDiagram({
          id: 'uikit-sankey',
          nodes: SANKEY_NODES,
          links: sankeyLinks,
          nodeKey: 'id',
          source: 'source',
          target: 'target',
          value: 'value',
          align: 'justify',
          nodeWidth: 14,
          nodePadding: 18,
          inset: { top: 10, right: 56, bottom: 10, left: 48 },
          marks: ({ nodes: layoutNodes, links: layoutLinks }) =>
            [
              link(layoutLinks, {
                id: 'uikit-sankey-links',
                x1: 'x1',
                y1: 'y1',
                x2: 'x2',
                y2: 'y2',
                key: 'key',
                stroke: (flow) => getSankeyStageColor(flow.sourceNode.data.stage),
                strokeOpacity: 0.34,
                strokeWidth: (flow) => Math.max(2, flow.width),
                curve: horizontalBezierCurve,
              }),
              rect(layoutNodes, {
                id: 'uikit-sankey-nodes',
                x1: 'x0',
                x2: 'x1',
                y1: 'y0',
                y2: 'y1',
                key: 'key',
                color: (node) => node.data.stage,
                radius: 4,
                inset: 0,
              }),
              text(layoutNodes, {
                id: 'uikit-sankey-labels',
                x: (node) => (node.layer === 0 ? node.x0 - 8 : node.x1 + 8),
                y: 'y',
                key: 'key',
                text: (node) => node.data.label,
                fill: 'var(--foreground)',
                fontSize: 11,
                fontWeight: 500,
                anchor: (node) => (node.layer === 0 ? 'end' : 'start'),
                dy: 4,
              }),
            ] as const,
        }),
      ],
      scales: { x: null, y: null },
      color: {
        domain: ['source', 'pipeline', 'output'],
        range: ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)'],
      },
      guides: false,
      margin: 0,
      svgAnimation: CHART_ANIMATION,
      tooltip: {
        use: tooltip,
        portal,
        className: CHART_TOOLTIP_CLASS,
        anchor: 'pointer',
        placement: ['top', 'right', 'left', 'bottom'],
        content: (points) => {
          const item = points[0]?.datum
          if (!item || typeof item !== 'object' || !('kind' in item)) {
            return { rows: [] }
          }
          if (item.kind === 'link') {
            return {
              title: `${item.sourceNode.data.label} → ${item.targetNode.data.label}`,
              rows: [
                {
                  label: 'Поток',
                  value: `${item.value} запусков`,
                  color: getSankeyStageColor(item.sourceNode.data.stage),
                  active: true,
                },
              ],
            }
          }
          return {
            title: item.data.label,
            rows: [
              {
                label: item.data.stage,
                value: `${item.value} всего`,
                color: getSankeyStageColor(item.data.stage),
                active: true,
              },
            ],
          }
        },
      },
    })
  }, [sankeyLinks])

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{content.sectionChartsTree}</CardTitle>
          <CardDescription>{content.chartsTreeSubtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer
            id="uikit-tree"
            config={HIERARCHY_CONFIG}
          >
            <TanStackChart
              definition={treeDefinition}
              height={240}
              initialWidth={560}
              ariaLabel="Дерево модулей платформы"
            />
          </ChartContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-base">{content.sectionChartsSankey}</CardTitle>
            <CardDescription>{content.chartsSankeySubtitle}</CardDescription>
          </div>
          <ChartLegend
            config={SANKEY_STAGE_CONFIG}
            keys={['source', 'pipeline', 'output']}
          />
        </CardHeader>
        <CardContent>
          <ChartContainer
            id="uikit-sankey"
            config={SANKEY_STAGE_CONFIG}
          >
            <TanStackChart
              definition={sankeyDefinition}
              height={240}
              initialWidth={560}
              ariaLabel="Потоки генерации документов"
            />
          </ChartContainer>
        </CardContent>
      </Card>
    </>
  )
}
