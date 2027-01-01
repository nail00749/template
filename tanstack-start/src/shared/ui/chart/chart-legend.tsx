import { useContext } from 'react'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import { ChartContext, getChartSeriesColor, type ChartConfig } from './chart-context'

export interface ChartLegendProps {
  config?: ChartConfig
  keys?: ReadonlyArray<string>
  activeKeys?: ReadonlySet<string>
  onToggleKey?: (key: string) => void
  values?: Partial<Record<string, ReactNode>>
  layout?: 'horizontal' | 'vertical'
  className?: string
}

export function ChartLegend({
  config: configProp,
  keys,
  activeKeys,
  onToggleKey,
  values,
  layout = 'horizontal',
  className,
}: ChartLegendProps) {
  const chartContext = useContext(ChartContext)
  const config = configProp ?? chartContext?.config ?? {}
  const entries = (keys ?? Object.keys(config))
    .filter((key) => Boolean(config[key]))
    .map((key, index) => ({
      key,
      item: config[key],
      color: getChartSeriesColor(config, key, index),
    }))

  if (entries.length === 0) {
    return null
  }

  return (
    <div
      data-slot="chart-legend"
      role="list"
      className={cn(
        layout === 'horizontal'
          ? 'flex flex-wrap items-center gap-x-4 gap-y-1.5'
          : 'flex flex-col gap-2',
        className,
      )}
    >
      {entries.map(({ key, item, color }) => {
        const isActive = activeKeys ? activeKeys.has(key) : true
        const Icon = item.icon
        const value = values?.[key]

        if (onToggleKey) {
          return (
            <div
              key={key}
              role="listitem"
            >
              <button
                type="button"
                aria-pressed={isActive}
                onClick={() => onToggleKey(key)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs transition-[opacity,color,background-color,scale] duration-150 hover:bg-muted active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60',
                  isActive ? 'text-foreground' : 'text-muted-foreground opacity-50',
                )}
              >
                {Icon ? (
                  <Icon className="size-3.5 shrink-0" />
                ) : (
                  <span
                    aria-hidden="true"
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                )}
                <span>{item.label}</span>
                {value !== undefined && (
                  <span className="font-medium text-foreground tabular-nums">{value}</span>
                )}
              </button>
            </div>
          )
        }

        return (
          <div
            key={key}
            role="listitem"
            className={cn(
              'flex items-center gap-2 text-xs',
              layout === 'vertical' ? 'justify-between' : 'inline-flex',
            )}
          >
            <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
              {Icon ? (
                <Icon className="size-3.5 shrink-0" />
              ) : (
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: color }}
                />
              )}
              <span className="truncate text-foreground">{item.label}</span>
            </span>
            {value !== undefined && (
              <span className="shrink-0 font-medium text-foreground tabular-nums">{value}</span>
            )}
          </div>
        )
      })}
    </div>
  )
}
