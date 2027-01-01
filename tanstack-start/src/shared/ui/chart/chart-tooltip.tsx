import { useContext } from 'react'
import { XIcon } from 'lucide-react'
import { useIntlayer } from 'react-intlayer'
import type { ChartValue } from '@tanstack/charts'
import type { ChartTooltipBodyRenderContext } from '@tanstack/charts/react/tooltip'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'
import styles from '../chart.module.css'
import { ChartContext, type ChartConfig } from './chart-context'

export interface ChartTooltipContentProps<
  TDatum = unknown,
  TXValue extends ChartValue = ChartValue,
  TYValue extends ChartValue = ChartValue,
> {
  context: ChartTooltipBodyRenderContext<TDatum, TXValue, TYValue>
  config?: ChartConfig
  indicator?: 'dot' | 'line'
  hideLabel?: boolean
  formatValue?: (value: string, label: string) => ReactNode
}

// TanStack measures the portal again one frame after React mounts its body.
// Let that correction snap, including when reusing a previously hidden portal.
function enableTooltipMotion(card: HTMLDivElement | null) {
  const portal = card?.closest('.ts-chart-tooltip')
  if (!portal || typeof requestAnimationFrame === 'undefined') {
    return
  }
  let frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => portal.setAttribute('data-positioned', ''))
  })
  return () => {
    cancelAnimationFrame(frame)
    portal.removeAttribute('data-positioned')
  }
}

const tooltipCard =
  'rounded-xl border border-border/80 bg-popover/90 p-2 text-xs text-popover-foreground tabular-nums backdrop-blur-md'

export function ChartTooltipContent<
  TDatum = unknown,
  TXValue extends ChartValue = ChartValue,
  TYValue extends ChartValue = ChartValue,
>({
  context,
  config: configProp,
  indicator = 'dot',
  hideLabel = false,
  formatValue,
}: ChartTooltipContentProps<TDatum, TXValue, TYValue>) {
  const chartContext = useContext(ChartContext)
  const chartContent = useIntlayer('shared-ui-chart')
  const config = configProp ?? chartContext?.config

  if (typeof context.content === 'string') {
    return (
      <div
        ref={enableTooltipMotion}
        className={cn(styles.tooltip, tooltipCard, 'min-w-32 px-3')}
      >
        {context.content}
      </div>
    )
  }

  const { title, rows } = context.content
  const showHeader = (!hideLabel && Boolean(title)) || context.pinned
  if (!showHeader && rows.length === 0) {
    return null
  }

  return (
    <div
      ref={enableTooltipMotion}
      className={cn(styles.tooltip, tooltipCard, 'min-w-48')}
    >
      {showHeader && (
        <div
          className={cn(
            'flex items-center justify-between gap-3 px-1.5 py-1',
            rows.length > 0 && 'mb-1 border-b border-border/60 pb-2',
          )}
        >
          {!hideLabel && title ? (
            <span className="font-semibold tracking-tight text-foreground">{title}</span>
          ) : (
            <span />
          )}
          {context.pinned && (
            <button
              type="button"
              onClick={context.dismiss}
              aria-label={chartContent.closeTooltip.value}
              className="-mr-1 inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-safe:transition-colors"
            >
              <XIcon className="size-3.5" />
            </button>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <div className="grid gap-0.5">
          {rows.map((row, index) => {
            const matchedConfig = config?.[row.label]
            const displayLabel = matchedConfig?.label ?? row.label
            const swatchColor = row.color ?? matchedConfig?.color
            const displayValue = formatValue ? formatValue(row.value, row.label) : row.value

            return (
              <div
                key={`${row.label}-${index}`}
                data-active={row.active ? 'true' : 'false'}
                className={cn(
                  'flex items-center justify-between gap-5 rounded-lg px-2 py-1.5 motion-safe:transition-colors',
                  row.active && 'bg-accent/70',
                )}
              >
                <span className="flex min-w-0 items-center gap-2.5 text-muted-foreground">
                  {swatchColor && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'shrink-0',
                        indicator === 'dot'
                          ? 'size-2 rounded-full shadow-[0_0_0_3px_color-mix(in_srgb,currentColor_14%,transparent)]'
                          : 'h-3.5 w-1 rounded-full',
                      )}
                      style={{ backgroundColor: swatchColor, color: swatchColor }}
                    />
                  )}
                  <span className={cn('truncate', row.active && 'font-medium text-foreground')}>
                    {displayLabel}
                  </span>
                </span>
                <span className="shrink-0 text-right font-semibold text-foreground tabular-nums">
                  {displayValue}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
