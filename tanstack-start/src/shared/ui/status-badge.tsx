import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/utils'

export type StatusBadgeTone = 'success' | 'warning' | 'error' | 'info' | 'neutral'

export interface StatusBadgeProps {
  tone?: StatusBadgeTone
  pulse?: boolean
  children: ReactNode
  className?: string
}

const CONTAINER_CLASSES: Record<StatusBadgeTone, string> = {
  success: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  warning: 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  error: 'border-destructive/25 bg-destructive/10 text-destructive',
  info: 'border-blue-500/25 bg-blue-500/10 text-blue-700 dark:text-blue-400',
  neutral: 'border-border bg-muted/60 text-muted-foreground',
}

const DOT_CLASSES: Record<StatusBadgeTone, string> = {
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  error: 'bg-destructive',
  info: 'bg-blue-500',
  neutral: 'bg-muted-foreground/70',
}

export function StatusBadge({
  tone = 'neutral',
  pulse = false,
  children,
  className,
}: StatusBadgeProps) {
  return (
    <span
      data-slot="status-badge"
      data-tone={tone}
      className={cn(
        'inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-[color,background-color,border-color] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
        CONTAINER_CLASSES[tone],
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="relative flex size-1.5 shrink-0"
      >
        {pulse && (
          <span
            className={cn(
              'absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 motion-reduce:animate-none',
              DOT_CLASSES[tone],
            )}
          />
        )}
        <span className={cn('relative inline-flex size-1.5 rounded-full', DOT_CLASSES[tone])} />
      </span>
      <span className="min-w-0 truncate">{children}</span>
    </span>
  )
}
