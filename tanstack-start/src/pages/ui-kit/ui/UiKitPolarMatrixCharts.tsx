import { useMemo, useState } from 'react'
import { cell, defineChart } from '@tanstack/charts'
import {
  angleGrid,
  polar,
  radialArea,
  radialDot,
  radialGrid,
  radialLine,
} from '@tanstack/charts/polar'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { scalePoint } from '@tanstack/charts/scales/point'
import { tooltip } from '@tanstack/charts/tooltip'
import { portal } from '@tanstack/charts/tooltip/portal'
import { useIntlayer } from 'react-intlayer'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { CHART_TOOLTIP_CLASS, ChartContainer, ChartLegend, TanStackChart } from '@/shared/ui/chart'
import {
  CHART_ANIMATION,
  getHeatBucket,
  HEAT_BUCKETS,
  HEATMAP_CONFIG,
  HEATMAP_DAYS,
  HEATMAP_SLOTS,
  RADAR_CONFIG,
  RADAR_METRICS,
  RADAR_TEAMS,
  type HeatmapRow,
  type RadarRow,
  type RadarTeamKey,
} from '../model/ui-kit-charts-config'

export interface UiKitPolarMatrixChartsProps {
  radar: readonly RadarRow[]
  heatmap: readonly HeatmapRow[]
}

export function UiKitPolarMatrixCharts({ radar, heatmap }: UiKitPolarMatrixChartsProps) {
  const content = useIntlayer('ui-kit-page')
  const [activeRadarTeams, setActiveRadarTeams] = useState<ReadonlySet<RadarTeamKey>>(
    () => new Set<RadarTeamKey>(['core', 'growth']),
  )

  const toggleRadarTeam = (key: string) => {
    if (key !== 'core' && key !== 'growth') {
      return
    }
    setActiveRadarTeams((prev) => {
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

  const radarDefinition = useMemo(() => {
    const visibleTeams = RADAR_TEAMS.filter((team) => activeRadarTeams.has(team))
    const closedRows = visibleTeams.flatMap((team) => {
      const teamRows = radar.filter((row) => row.team === team)
      return teamRows.length > 0 ? [...teamRows, { ...teamRows[0], id: `${team}-close` }] : []
    })
    const dotRows = radar.filter((row) => activeRadarTeams.has(row.team))

    return defineChart({
      marks: [
        polar({
          inset: 14,
          radiusRatio: 0.72,
          scales: {
            angle: { scale: scalePoint<string>().domain([...RADAR_METRICS]), wrap: true },
            radius: { scale: scaleLinear().domain([0, 100]) },
          },
          guides: [
            radialGrid({
              values: [25, 50, 75, 100],
              shape: 'polygon',
              stroke: 'var(--border)',
              strokeOpacity: 0.7,
            }),
            angleGrid({
              labels: true,
              stroke: 'var(--border)',
              strokeOpacity: 0.55,
              labelFill: 'var(--muted-foreground)',
              labelFontSize: 11,
              labelOffset: 10,
            }),
          ],
          marks: [
            radialArea(closedRows, {
              id: 'uikit-radar-area',
              angle: 'metric',
              radius: 'score',
              z: 'team',
              color: 'team',
              fillOpacity: 0.2,
            }),
            radialLine(closedRows, {
              id: 'uikit-radar-line',
              angle: 'metric',
              radius: 'score',
              z: 'team',
              color: 'team',
              strokeWidth: 2,
            }),
            radialDot(dotRows, {
              id: 'uikit-radar-dots',
              angle: 'metric',
              radius: 'score',
              key: 'id',
              color: 'team',
              r: 4,
              stroke: 'var(--background)',
              strokeWidth: 1.5,
            }),
          ],
        }),
      ],
      scales: { x: null, y: null },
      color: {
        domain: ['core', 'growth'],
        range: ['var(--chart-1)', 'var(--chart-2)'],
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
          const matchingMetric = radar.filter(
            (item) => item.metric === row.metric && activeRadarTeams.has(item.team),
          )
          return {
            title: row.metric,
            rows: matchingMetric.map((item) => ({
              label: item.team,
              value: `${item.score} / 100`,
              color: item.team === 'core' ? 'var(--chart-1)' : 'var(--chart-2)',
              active: item.team === row.team,
            })),
          }
        },
      },
    })
  }, [activeRadarTeams, radar])

  const heatmapDefinition = useMemo(() => {
    return defineChart({
      marks: [
        cell(heatmap, {
          id: 'uikit-heatmap',
          x: 'day',
          y: 'slot',
          key: 'id',
          color: (row) => getHeatBucket(row.value),
          inset: 3,
          radius: 6,
        }),
      ],
      scales: {
        x: {
          scale: () =>
            scaleBand<string>()
              .domain([...HEATMAP_DAYS])
              .padding(0.08),
        },
        y: {
          scale: () =>
            scaleBand<string>()
              .domain([...HEATMAP_SLOTS])
              .padding(0.1),
        },
      },
      color: {
        domain: [...HEAT_BUCKETS],
        range: [
          'color-mix(in srgb, var(--chart-1) 16%, var(--muted))',
          'color-mix(in srgb, var(--chart-1) 36%, var(--muted))',
          'color-mix(in srgb, var(--chart-1) 58%, var(--muted))',
          'color-mix(in srgb, var(--chart-1) 80%, var(--muted))',
          'var(--chart-1)',
        ],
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
          const bucket = getHeatBucket(row.value)
          return {
            title: `${row.day} · ${row.slot}`,
            rows: [
              {
                label: bucket,
                value: `${row.value} генераций`,
                color: HEATMAP_CONFIG[bucket]?.color ?? 'var(--chart-1)',
                active: true,
              },
            ],
          }
        },
      },
    })
  }, [heatmap])

  return (
    <>
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-base">{content.sectionChartsRadar}</CardTitle>
            <CardDescription>{content.chartsRadarSubtitle}</CardDescription>
          </div>
          <ChartLegend
            config={RADAR_CONFIG}
            keys={RADAR_TEAMS}
            activeKeys={activeRadarTeams}
            onToggleKey={toggleRadarTeam}
          />
        </CardHeader>
        <CardContent>
          <ChartContainer
            id="uikit-radar"
            config={RADAR_CONFIG}
          >
            <TanStackChart
              definition={radarDefinition}
              height={250}
              initialWidth={560}
              ariaLabel="Профиль метрик команд"
            />
          </ChartContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-base">{content.sectionChartsHeatmap}</CardTitle>
            <CardDescription>{content.chartsHeatmapSubtitle}</CardDescription>
          </div>
          <ChartLegend
            config={HEATMAP_CONFIG}
            keys={['l1', 'l3', 'l5']}
          />
        </CardHeader>
        <CardContent>
          <ChartContainer
            id="uikit-heatmap"
            config={HEATMAP_CONFIG}
          >
            <TanStackChart
              definition={heatmapDefinition}
              height={250}
              initialWidth={560}
              ariaLabel="Тепловая карта активности генераций"
            />
          </ChartContainer>
        </CardContent>
      </Card>
    </>
  )
}
