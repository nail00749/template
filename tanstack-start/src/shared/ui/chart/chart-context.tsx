import { createContext, useContext, useId, useMemo } from 'react'
import type { ComponentProps, ComponentType, CSSProperties, ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'

export const CHART_TOOLTIP_CLASS = 'ts-chart-tooltip'

const DEFAULT_PALETTE = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
] as const

export interface ChartSeriesConfig {
  label: ReactNode
  color?: string
  icon?: ComponentType<{ className?: string }>
}

export type ChartConfig = Record<string, ChartSeriesConfig>

export interface ChartContextValue {
  config: ChartConfig
  chartId: string
}

export const ChartContext = createContext<ChartContextValue | null>(null)

export function useChart(): ChartContextValue {
  const context = useContext(ChartContext)
  if (!context) {
    throw new Error('useChart must be used within a <ChartContainer />')
  }
  return context
}

export function getChartSeriesColor(config: ChartConfig, key: string, fallbackIndex = 0): string {
  const configured = config[key]?.color
  if (configured) {
    return configured
  }
  return DEFAULT_PALETTE[fallbackIndex % DEFAULT_PALETTE.length]
}

export interface ChartContainerProps extends ComponentProps<'div'> {
  config: ChartConfig
  id?: string
}

export function ChartContainer({
  id,
  config,
  className,
  style,
  children,
  ...props
}: ChartContainerProps) {
  const reactId = useId()
  const chartId = `chart-${(id ?? reactId).replaceAll(':', '')}`

  const cssVariables = useMemo(() => {
    const vars: Record<string, string> = {}
    const entries = Object.entries(config)
    for (const [index, [key, item]] of entries.entries()) {
      const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, '-')
      vars[`--color-${safeKey}`] = item.color ?? DEFAULT_PALETTE[index % DEFAULT_PALETTE.length]
    }
    return vars
  }, [config])

  const contextValue = useMemo<ChartContextValue>(() => ({ config, chartId }), [config, chartId])

  return (
    <ChartContext.Provider value={contextValue}>
      <div
        data-slot="chart"
        data-chart={chartId}
        className={cn('w-full min-w-0 text-xs text-muted-foreground', className)}
        style={{ ...cssVariables, ...style } as CSSProperties}
        {...props}
      >
        {children}
      </div>
    </ChartContext.Provider>
  )
}
