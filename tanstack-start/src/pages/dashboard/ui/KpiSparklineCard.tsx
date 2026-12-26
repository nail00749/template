import { useMemo } from 'react'
import { areaY, defineChart, lineY } from '@tanstack/charts'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { Chart } from '@tanstack/charts/react'
import { Card } from '@/shared/ui/card'
import { monotoneXCurve } from '@/shared/ui/chart'
import { cn } from '@/shared/lib/utils'
import type { DashboardKpi } from '../model/dashboard-data'

interface KpiSparklineCardProps {
  kpi: DashboardKpi
  label: string
  periodNote: string
}

export function KpiSparklineCard({ kpi, label, periodNote }: KpiSparklineCardProps) {
  const gradientId = `kpi-sparkline-${kpi.id}`

  const definition = useMemo(() => {
    const values = kpi.sparkline.map((point) => point.value)
    const min = Math.min(...values)
    const max = Math.max(...values)
    const span = Math.max(max - min, 1)
    const domainMin = min - span * 0.18
    const domainMax = max + span * 0.14

    return defineChart({
      marks: [
        areaY(kpi.sparkline, {
          x: 'step',
          y1: domainMin,
          y2: 'value',
          fill: `url(#${gradientId})`,
          curve: monotoneXCurve,
        }),
        lineY(kpi.sparkline, {
          x: 'step',
          y: 'value',
          stroke: kpi.accentColor,
          strokeWidth: 1.75,
          curve: monotoneXCurve,
        }),
      ],
      scales: {
        x: {
          scale: scaleLinear().domain([0, Math.max(kpi.sparkline.length - 1, 1)]),
        },
        y: {
          scale: scaleLinear().domain([domainMin, domainMax]),
        },
      },
      gradients: [
        {
          id: gradientId,
          x1: 0,
          y1: 0,
          x2: 0,
          y2: 1,
          stops: [
            { offset: 0, color: kpi.accentColor, opacity: 0.24 },
            { offset: 1, color: kpi.accentColor, opacity: 0 },
          ],
        },
      ],
      guides: false,
      margin: 0,
      clip: true,
      keyboard: false,
      focus: false,
      svgAnimation: true,
    })
  }, [gradientId, kpi.accentColor, kpi.sparkline])

  return (
    <Card className="gap-3 py-4 shadow-xs transition-colors duration-150 hover:border-foreground/15">
      <div className="flex items-start justify-between gap-2 px-5">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <span
          className={cn(
            'text-xs font-medium tabular-nums',
            kpi.positive ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive',
          )}
        >
          {kpi.deltaLabel}
        </span>
      </div>

      <div className="flex items-end justify-between gap-3 px-5">
        <div className="min-w-0 space-y-0.5">
          <div className="text-2xl leading-none font-semibold tracking-[-0.025em] text-foreground tabular-nums">
            {kpi.formattedValue}
          </div>
          <p className="truncate text-xs text-muted-foreground">{periodNote}</p>
        </div>

        <div
          aria-hidden="true"
          className="w-24 shrink-0"
        >
          <Chart
            definition={definition}
            width={96}
            height={38}
            idPrefix={gradientId}
            ariaLabel={label}
          />
        </div>
      </div>
    </Card>
  )
}
