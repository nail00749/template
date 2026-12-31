import { Meter as MeterPrimitive } from '@base-ui/react/meter'
import { cn } from '@/shared/lib/utils'

export type MeterTone = 'default' | 'success' | 'warning' | 'destructive'

export interface MeterProps extends MeterPrimitive.Root.Props {
  tone?: MeterTone
  indicatorClassName?: string
  trackClassName?: string
}

const TONE_INDICATOR_CLASS: Record<MeterTone, string> = {
  default: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-amber-500',
  destructive: 'bg-destructive',
}

function Meter({
  className,
  children,
  tone = 'default',
  indicatorClassName,
  trackClassName,
  ...props
}: MeterProps) {
  return (
    <MeterPrimitive.Root
      data-slot="meter"
      data-tone={tone}
      className={cn('flex flex-col gap-1.5', className)}
      {...props}
    >
      {children}
      <MeterPrimitive.Track
        data-slot="meter-track"
        className={cn('relative h-2 w-full overflow-hidden rounded-full bg-muted', trackClassName)}
      >
        <MeterPrimitive.Indicator
          data-slot="meter-indicator"
          className={cn(
            'h-full rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
            TONE_INDICATOR_CLASS[tone],
            indicatorClassName,
          )}
        />
      </MeterPrimitive.Track>
    </MeterPrimitive.Root>
  )
}

function MeterLabel({ className, ...props }: MeterPrimitive.Label.Props) {
  return (
    <MeterPrimitive.Label
      data-slot="meter-label"
      className={cn('text-xs font-medium text-foreground', className)}
      {...props}
    />
  )
}

function MeterValue({ className, ...props }: MeterPrimitive.Value.Props) {
  return (
    <MeterPrimitive.Value
      data-slot="meter-value"
      className={cn('font-mono text-xs text-muted-foreground tabular-nums', className)}
      {...props}
    />
  )
}

export { Meter, MeterLabel, MeterValue }
